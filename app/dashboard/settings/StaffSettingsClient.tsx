'use client'

import { useState } from 'react'
import { Tabs } from '../Tabs'
import { RosterManager } from '../RosterManager'
import { EventGroupsManager } from '../EventGroupsManager'
import { LoginsManager } from '../LoginsManager'
import { RulesManager } from '../RulesManager'
import { ActivityLog } from '../ActivityLog'

export function StaffSettingsClient() {
  const [tab, setTab] = useState('team')
  return (
    <main className="min-h-dvh bg-beige-light p-4 md:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
        <div>
          <h1 className="font-heading text-brown text-3xl">Settings</h1>
          <p className="font-body text-brown-light text-sm mt-1">Staff, logins and event setup.</p>
        </div>
        <Tabs
          tabs={[
            { key: 'team', label: 'Team' },
            { key: 'logins', label: 'Logins' },
            { key: 'groups', label: 'Event Groups' },
            { key: 'rules', label: 'Rules' },
            { key: 'activity', label: 'Activity' },
          ]}
          active={tab}
          onChange={setTab}
        />
        {tab === 'team' && <RosterManager />}
        {tab === 'logins' && <LoginsManager />}
        {tab === 'groups' && <EventGroupsManager />}
        {tab === 'rules' && <RulesManager />}
        {tab === 'activity' && <ActivityLog />}
      </div>
    </main>
  )
}
