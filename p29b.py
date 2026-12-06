p = 'app/dashboard/ManagerDashboard.tsx'
s = open(p, encoding='utf-8').read()
D = '—'
UP, DOWN = '▲', '▼'

def swap(old, new):
    global s
    assert s.count(old) == 1, (s.count(old), old[:70])
    s = s.replace(old, new)

swap("  icon, label, value, href, onClick,\n}: {\n", "  icon, label, value, href, onClick, delta,\n}: {\n")
swap("  onClick?: () => void\n}) {\n",
     "  onClick?: () => void\n  delta?: { text: string; good: boolean | null }\n}) {\n")
swap("      <p className=\"text-xs text-brown-light font-body\">{label}</p>\n    </>\n",
     "      <p className=\"text-xs text-brown-light font-body\">{label}</p>\n"
     "      {delta && (\n"
     "        <p className={`text-xs font-semibold font-body ${delta.good === null ? 'text-brown-light' : delta.good ? 'text-green-700' : 'text-red-700'}`}>\n"
     "          {delta.text} <span className=\"font-normal text-brown-light\">vs previous</span>\n"
     "        </p>\n"
     "      )}\n    </>\n")

swap("  const [printAll, setPrintAll] = useState(false)\n",
     "  const [printAll, setPrintAll] = useState(false)\n"
     "  const [compareOn, setCompareOn] = useState(false)\n"
     "  const [prevStats, setPrevStats] = useState<Stats | null>(null)\n\n"
     "  function dlt(cur: number | null | undefined, prev: number | null | undefined, unit = '', better: 'high' | 'low' = 'high') {\n"
     "    if (!compareOn || !prevStats || cur == null || prev == null) return undefined\n"
     "    const d = Math.round((cur - prev) * 10) / 10\n"
     "    if (d === 0) return { text: 'no change', good: null as boolean | null }\n"
     "    const up = d > 0\n"
     "    return { text: `${up ? '" + UP + "' : '" + DOWN + "'} ${Math.abs(d)}${unit}`, good: (better === 'high' ? up : !up) as boolean | null }\n"
     "  }\n")

swap("  }, [branchFilter, outletFilter, groupFilter, startDate, endDate])\n",
     "  }, [branchFilter, outletFilter, groupFilter, startDate, endDate])\n\n"
     "  // The period of equal length straight before the chosen dates\n"
     "  useEffect(() => {\n"
     "    if (!restored || !compareOn || !startDate || !endDate) {\n      setPrevStats(null)\n      return\n    }\n"
     "    const st = new Date(startDate + 'T00:00:00')\n"
     "    const en = new Date(endDate + 'T00:00:00')\n"
     "    const days = Math.round((en.getTime() - st.getTime()) / 86400000) + 1\n"
     "    if (!(days >= 1)) {\n      setPrevStats(null)\n      return\n    }\n"
     "    const pe = new Date(st)\n    pe.setDate(pe.getDate() - 1)\n"
     "    const ps = new Date(pe)\n    ps.setDate(ps.getDate() - (days - 1))\n"
     "    const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`\n"
     "    const q = new URLSearchParams({ branch: branchFilter, outlet: outletFilter, startDate: f(ps), endDate: f(pe) })\n"
     "    if (groupFilter !== 'all') q.set('group', groupFilter)\n"
     "    let cancelled = false\n"
     "    fetch(`/api/dashboard/stats?${q.toString()}`)\n"
     "      .then((r) => (r.ok ? r.json() : null))\n"
     "      .then((d) => { if (!cancelled) setPrevStats(d) })\n"
     "      .catch(() => { if (!cancelled) setPrevStats(null) })\n"
     "    return () => { cancelled = true }\n"
     "  }, [restored, compareOn, startDate, endDate, branchFilter, outletFilter, groupFilter])\n")

swap("          <div className=\"grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end\">\n",
     "          <label className=\"flex items-center gap-2 text-xs text-brown-light font-body cursor-pointer\">\n"
     "            <input type=\"checkbox\" checked={compareOn} onChange={(e) => setCompareOn(e.target.checked)} />\n"
     "            Compare with the previous period\n"
     "            {compareOn && !(startDate && endDate) && <span className=\"text-orange\">(pick a From and To date)</span>}\n"
     "          </label>\n"
     "          <div className=\"grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end\">\n")

swap("label=\"Total Feedback\" value={stats.totalCount} href={feedbackLink()} />",
     "label=\"Total Feedback\" value={stats.totalCount} href={feedbackLink()} delta={dlt(stats.totalCount, prevStats?.totalCount)} />")
swap("label=\"Overall Avg\" value={stats.avgOverall || '" + D + "'} onClick={() => goToTab('trends')} />",
     "label=\"Overall Avg\" value={stats.avgOverall || '" + D + "'} onClick={() => goToTab('trends')} delta={dlt(stats.avgOverall || null, prevStats?.avgOverall || null)} />")
swap("                value={stats.nps.score ?? '" + D + "'}\n                onClick={() => goToTab('trends')}\n",
     "                value={stats.nps.score ?? '" + D + "'}\n                onClick={() => goToTab('trends')}\n                delta={dlt(stats.nps.score, prevStats?.nps.score)}\n")
swap("                value={stats.csat.percent != null ? `${stats.csat.percent}%` : '" + D + "'}\n                onClick={() => goToTab('trends')}\n",
     "                value={stats.csat.percent != null ? `${stats.csat.percent}%` : '" + D + "'}\n                onClick={() => goToTab('trends')}\n                delta={dlt(stats.csat.percent, prevStats?.csat.percent, ' pts')}\n")
swap("label=\"Repeat Guests\" value={stats.repeatGuestCount} onClick={() => goToTab('people')} />",
     "label=\"Repeat Guests\" value={stats.repeatGuestCount} onClick={() => goToTab('people')} delta={dlt(stats.repeatGuestCount, prevStats?.repeatGuestCount)} />")
open(p, 'w', encoding='utf-8').write(s)
print('previous-period arrows OK')
