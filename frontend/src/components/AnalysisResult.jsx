import React from 'react'
import AdvicePanel from './AdvicePanel.jsx'
import AqiBanner from './AqiBanner.jsx'
import ProviderBadge from './ProviderBadge.jsx'

export default function AnalysisResult({ data }) {
  return (
    <div className="space-y-5" aria-live="polite">
      <AqiBanner data={data} />
      <ProviderBadge data={data} />
      <AdvicePanel data={data} />
    </div>
  )
}