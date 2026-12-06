def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        assert s.count(old) == 1, (p, s.count(old), old[:70])
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)

patch('app/dashboard/ManagerDashboard.tsx', [
    ("import { CompareTab } from './CompareTab'\n",
     "import { CompareTab } from './CompareTab'\nimport { QuickDates } from './QuickDates'\n"),
    ("          <div className=\"flex gap-2 items-center flex-wrap\">\n            <label className=\"text-xs text-brown-light font-body\">From</label>\n",
     "          <QuickDates from={startDate} to={endDate} onChange={(f, t) => { setStartDate(f); setEndDate(t) }} />\n"
     "          <div className=\"flex gap-2 items-center flex-wrap\">\n            <label className=\"text-xs text-brown-light font-body\">From</label>\n"),
])

patch('app/dashboard/feedback/FeedbackTable.tsx', [
    ("import { ResolveButton } from '../ResolveControls'\n",
     "import { ResolveButton } from '../ResolveControls'\nimport { QuickDates } from '../QuickDates'\n"),
    ("<input type=\"date\" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className={selectCls} aria-label=\"From date\" />",
     "<QuickDates from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); setPage(1) }} />\n"
     "            <input type=\"date\" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className={selectCls} aria-label=\"From date\" />"),
])

patch('app/dashboard/CompareTab.tsx', [
    ("import { DASHBOARD_REFRESH_EVENT } from './DashboardNav'\n",
     "import { DASHBOARD_REFRESH_EVENT } from './DashboardNav'\nimport { QuickDates } from './QuickDates'\n"),
    ("<input type=\"date\" value={sh.from} onChange={(e) => setSh({ ...sh, from: e.target.value })} className={selectCls} aria-label=\"From date\" />",
     "<QuickDates from={sh.from} to={sh.to} onChange={(f, t) => setSh({ ...sh, from: f, to: t })} />\n"
     "              <input type=\"date\" value={sh.from} onChange={(e) => setSh({ ...sh, from: e.target.value })} className={selectCls} aria-label=\"From date\" />"),
])
print('quick dates OK')
