"""Pure API-v1 browser snapshot producer, not a gateway or authorization layer."""

import json
import re


_ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}', re.ASCII)
_LIVE = {'id', 'project_id', 'title', 'status', 'parent_id', 'dependencies', 'deleted', 'conflicted'}
_ITEM_TEXT = dict.fromkeys(('owner', 'configured_model', 'configured_effort', 'quota_policy'), 8192)
_ITEM_TEXT.update(dict.fromkeys(('description', 'next_step', 'acceptance', 'plan', 'result'), 262144))
_ITEM_OPTIONAL = set(_ITEM_TEXT) | {'priority', 'difficulty', 'documents'}
_AGENT_TEXT = dict.fromkeys(('name', 'configured_model', 'configured_effort', 'observed_model',
                           'observed_effort'), 8192)
_AGENT_TEXT.update(activity=262144, observed_at=80)
_AGENT_OPTIONAL = set(_AGENT_TEXT) | {'task_id'}
_STATES = {'backlog', 'ready', 'in_progress', 'waiting_quota', 'waiting_owner', 'waiting_merge',
           'pending_acceptance', 'done', 'cancelled', 'unknown'}
_TOP = {'items', 'agents', 'conflicts', 'replica'}


def _check(condition):
    if not condition:
        raise ValueError('invalid_workspace_snapshot_projection_input')


def _identifier(value):
    _check(type(value) is str and _ID.fullmatch(value) is not None)
    return value


def _array(value, limit):
    _check(type(value) is list and len(value) <= limit)
    return value


def _scope(row, project):
    _check(type(row) is dict and row.get('project_id') == project)
    return row


def _text(value, limit, budget):
    _check(type(value) is str and len(value) <= limit)
    try:
        length = len(value.encode('utf-16-le')) // 2
    except UnicodeEncodeError:
        _check(False)
    budget[0] -= length
    _check(length <= limit and budget[0] >= 0)
    return value


def _related(value, visible):
    if value is None:
        return None
    identity = _identifier(value)
    return identity if identity in visible else None


def _index(rows, project):
    entries = {}
    for row in rows:
        _scope(row, project)
        identity = _identifier(row.get('id'))
        _check(identity not in entries)
        entries[identity] = row
    return entries


def project_browser_snapshot_v1(snapshot, *, bound_project_id,
                                item_fields=frozenset(), agent_fields=frozenset()):
    """Encode a private, already row-scoped snapshot as UTF-8 bytes.

    All inputs and field entitlements must come from server-side authorization.
    Relationship IDs outside the visible live item set are omitted; completeness
    is not implied. Callers must separately authorize any requested display text
    or documents on every row where those fields could be present. This function
    does not infer application-specific sensitivity from free text.
    """
    project = _identifier(bound_project_id)
    _check(type(item_fields) is frozenset and item_fields <= _ITEM_OPTIONAL and
           type(agent_fields) is frozenset and agent_fields <= _AGENT_OPTIONAL)
    _check(type(snapshot) is dict and snapshot.keys() == _TOP and type(snapshot['replica']) is dict)
    items = _index(_array(snapshot['items'], 1000), project)
    agents = _index(_array(snapshot['agents'], 256), project)
    conflicts = _array(snapshot['conflicts'], 1000)
    for row in items.values():
        _check(type(row.get('deleted')) is bool)
    visible = {key for key, row in items.items() if not row['deleted']}
    budget = [3_000_000]
    output = dict(items=[], agents=[], conflicts=[], replica={})
    for identity, source in items.items():
        row = dict(id=identity, project_id=project, deleted=source['deleted'])
        if not row['deleted']:
            _check(_LIVE <= source.keys() and type(source['conflicted']) is bool)
            status = source['status']
            _check(type(status) is str and status in _STATES)
            title = _text(source['title'], 8192, budget)
            _check(bool(title.strip()))
            parent = _related(source['parent_id'], visible)
            raw_deps = [_identifier(dep) for dep in _array(source['dependencies'], 256)]
            _check(parent != identity and identity not in raw_deps and len(set(raw_deps)) == len(raw_deps))
            deps = [dep for dep in raw_deps if dep in visible]
            row.update(title=title, status=status, conflicted=source['conflicted'],
                       parent_id=parent, dependencies=deps)
            for field, limit in _ITEM_TEXT.items():
                if field in item_fields and field in source:
                    row[field] = _text(source[field], limit, budget)
            if 'priority' in item_fields and 'priority' in source:
                value = source['priority']
                _check(type(value) is int and 0 <= value <= 10)
                row['priority'] = value
            if 'difficulty' in item_fields and 'difficulty' in source:
                value = source['difficulty']
                _check(type(value) is str and value in ('', 'D1', 'D2', 'D3'))
                row['difficulty'] = value
            if 'documents' in item_fields and 'documents' in source:
                docs = []
                doc_ids = set()
                for doc in _array(source['documents'], 128):
                    _check(type(doc) is dict)
                    key = _identifier(doc.get('id'))
                    _check(key not in doc_ids)
                    doc_ids.add(key)
                    docs.append(dict(id=_text(key, 128, budget), title=_text(doc.get('title'), 8192, budget),
                                     body=_text(doc.get('body'), 262144, budget)))
                row['documents'] = docs
            budget[0] -= len(parent or '') + sum(map(len, deps))
        budget[0] -= len(identity) + len(project)
        output['items'].append(row)
    for identity, source in agents.items():
        row = dict(id=identity, project_id=project)
        for field, limit in _AGENT_TEXT.items():
            if field in agent_fields and field in source:
                value = source[field]
                row[field] = None if field == 'observed_at' and value is None else _text(value, limit, budget)
        if 'task_id' in agent_fields and 'task_id' in source:
            row['task_id'] = _related(source['task_id'], visible)
            budget[0] -= len(row['task_id'] or '')
        budget[0] -= len(identity) + len(project)
        output['agents'].append(row)
    conflicting_live_items = set()
    for source in conflicts:
        _scope(source, project)
        kind, identity = source.get('entity_type'), _identifier(source.get('entity_id'))
        _check((kind == 'item' and identity in items) or (kind == 'agent' and identity in agents))
        if kind == 'item' and identity not in visible:
            continue
        budget[0] -= len(project)
        output['conflicts'].append(dict(project_id=project, entity_type=kind))
        if kind == 'item':
            conflicting_live_items.add(identity)
    # A scoped explicit conflict cannot disappear merely because a redundant
    # WorkItem summary says false. Do not export conflict identity or details.
    for row in output['items']:
        if row['id'] in conflicting_live_items:
            row['conflicted'] = True
    _check(budget[0] >= 0)
    body = json.dumps(output, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')
    _check(len(body) <= 8 * 1024 * 1024)
    return body
