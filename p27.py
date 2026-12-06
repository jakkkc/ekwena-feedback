p = 'app/dashboard/ManagerDashboard.tsx'
s = open(p, encoding='utf-8').read()
pairs = [
    ("import { Tabs } from './Tabs'\n",
     "import { Tabs } from './Tabs'\nimport { CompareTab } from './CompareTab'\n"),
    ("['overview', 'trends', 'people', 'groups', 'comments'].includes(v.tab)",
     "['overview', 'trends', 'people', 'groups', 'comments', 'compare'].includes(v.tab)"),
    ("            { key: 'comments', label: 'Comments' },\n",
     "            { key: 'comments', label: 'Comments' },\n            { key: 'compare', label: 'Compare' },\n"),
    ("        {loading || !stats ? (\n",
     "        {tab === 'compare' ? (\n          <CompareTab />\n        ) : loading || !stats ? (\n"),
]
for old, new in pairs:
    assert s.count(old) == 1, (s.count(old), old[:60])
    s = s.replace(old, new)
open(p, 'w', encoding='utf-8').write(s)
print('compare tab wired OK')
