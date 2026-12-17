import { useMutation, useQuery } from '@tanstack/react-query'
import { getDonationAdminOverview, settleDonationRound } from '../api'
import { useAdminOutlet } from '../hooks/useAdminOutlet'
import { formatAmount, formatTime } from '../lib/format'

export default function DonationPage() {
  const { token, profile } = useAdminOutlet()
  const enabled = profile.username === 'admin'
  const overview = useQuery({ queryKey: ['admin', 'donation'], queryFn: () => getDonationAdminOverview(token), enabled })
  const settle = useMutation({ mutationFn: () => settleDonationRound(token), onSuccess: () => overview.refetch() })
  if (!enabled) return <section className="panel"><p className="status error">当前账号没有捐赠生态管理权限。</p></section>
  const data = overview.data
  return <div className="page-stack">
    <header className="page-titlebar"><div className="page-header"><p className="eyebrow">Donation Ecosystem</p><h1>SPACE 捐赠管理</h1></div><button className="primary" disabled={settle.isPending} onClick={() => settle.mutate()}>{settle.isPending ? '检查中...' : '手动检查结算'}</button></header>
    {overview.error && <p className="status error">{overview.error.message}</p>}
    <section className="summary-row">
      <div className="summary-card"><span>当前轮次</span><strong>{data?.round.roundNo ?? '-'}</strong><small>{data?.round.status ?? '-'}</small></div>
      <div className="summary-card"><span>凭证 / 人数</span><strong>{data?.round.ticketCount ?? 0} / {data?.round.participantCount ?? 0}</strong><small>最低 {data?.round.minTicketCount ?? 0} 份 / {data?.round.minParticipantCount ?? 0} 人</small></div>
      <div className="summary-card"><span>本轮捐赠</span><strong>{formatAmount(data?.round.totalSpaceAmount, { display: true })}</strong><small>下次检查 {formatTime(data?.round.scheduledAt)}</small></div>
      <div className="summary-card"><span>待处理销毁</span><strong>{formatAmount(data?.state.pendingBurnSpace, { display: true })}</strong><small>累计已处理 {formatAmount(data?.state.totalProcessedBurnSpace, { display: true })}</small></div>
    </section>
    <section className="panel"><div className="panel-head"><h2>当前配置</h2></div><dl className="buyback-detail-grid">
      <div><dt>状态</dt><dd>{data?.config.enabled ? '已开启' : '已关闭'}</dd></div><div><dt>每份价格</dt><dd>{formatAmount(data?.config.ticketPrice)} SPACE</dd></div><div><dt>每 SPACE 贡献值</dt><dd>{formatAmount(data?.config.contributionPerSpace)}</dd></div><div><dt>最低凭证</dt><dd>{data?.config.minTicketCount ?? '-'}</dd></div><div><dt>最低人数</dt><dd>{data?.config.minParticipantCount ?? '-'}</dd></div><div><dt>检查周期</dt><dd>{(data?.config.intervalSeconds ?? 0) / 3600} 小时</dd></div><div><dt>回馈比例</dt><dd>{(data?.config.rewardBp ?? 0) / 100}%</dd></div><div><dt>做市商资格</dt><dd>{formatAmount(data?.config.marketMakerContributionPrice)} 贡献值</dd></div>
    </dl></section>
    {settle.error && <p className="status error">{settle.error.message}</p>}
  </div>
}
