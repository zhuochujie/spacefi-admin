import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import copy from 'copy-to-clipboard'
import {
  getDonationAdminOverview,
  getContributionBurnState,
  getDonationRounds,
  getDonationRoundAudit,
  getDonationRoundParticipants,
  settleDonationRound,
} from '../api'
import { Pagination } from '../components/common/Pagination'
import { useAdminOutlet } from '../hooks/useAdminOutlet'
import { formatAmount } from '../lib/format'

const fmt = (v?: string) =>
  v == null ? '—' : formatAmount(v, { display: true })
const time = (v?: number | null) =>
  v
    ? new Date(v * 1000).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour12: false,
      })
    : '—'
const status = (s?: string) =>
  s === 'settled'
    ? '已结算'
    : s === 'waiting_minimum'
      ? '门槛不足，已顺延'
      : s === 'open'
        ? '进行中'
        : '—'
const fields = (items: [string, ReactNode][]) => (
  <dl className="buyback-detail-grid">
    {items.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
)

function RoundDetail({
  id,
  token,
  close,
}: {
  id: number
  token: string
  close: () => void
}) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const participants = useQuery({
    queryKey: ['admin', 'donation', 'participants', id, page],
    enabled: open,
    queryFn: () => getDonationRoundParticipants(token, id, page),
  })
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [close])
  const q = useQuery({
    queryKey: ['admin', 'donation', 'round', id],
    queryFn: () => getDonationRoundAudit(token, id),
  })
  const d = q.data
  return (
    <div className="modal-backdrop" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="轮次详情"
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2>轮次详情 · {d?.roundNo ?? '…'}</h2>
          <button autoFocus className="secondary" onClick={close}>
            关闭
          </button>
        </header>
        {q.isPending && <p>正在核对本轮凭证…</p>}
        {q.error && <p className="status error">{q.error.message}</p>}
        {d && (
          <>
            {fields([
              ['状态', status(d.status)],
              ['开始时间', time(d.startAt)],
              ['计划结算（北京时间）', time(d.scheduledAt)],
              ['实际结算', time(d.settledAt)],
              ['本轮捐献（SPACE）', fmt(d.totalSpaceAmount)],
              ['回馈池（SPACE）', fmt(d.rewardPoolAmount)],
              ['每份价格', fmt(d.ticketPrice) + ' SPACE'],
              ['本轮周期', d.intervalSeconds / 3600 + ' 小时'],
              ['本轮回馈比例', d.rewardBp / 100 + '%'],
              ['凭证 / 最低', d.ticketCount + ' / ' + d.minTicketCount + ' 份'],
              [
                '人数 / 最低',
                d.participantCount + ' / ' + d.minParticipantCount + ' 人',
              ],
              ['实际明细', d.tickets + ' 份 · ' + d.people + ' 人'],
              ['人数与票数核对', d.countsMatch ? '记录一致' : '不一致，请核查'],
            ])}
            <button
              className="secondary"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? '收起' : '查看'}本轮参与明细
            </button>
            {open && (
              <div>
                {participants.isFetching && (
                  <p role="status">正在查询本轮参与明细…</p>
                )}
                {participants.error && (
                  <p className="status error">{participants.error.message}</p>
                )}
                {participants.data && (
                  <>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>参与地址</th>
                            <th>持票数</th>
                            <th>捐献 SPACE</th>
                            <th>回馈</th>
                          </tr>
                        </thead>
                        <tbody>
                          {participants.data.list.map((user) => (
                            <tr key={user.accountId}>
                              <td>{user.address}</td>
                              <td>{user.ticketCount}</td>
                              <td>{fmt(user.donated)}</td>
                              <td>{user.isWinner ? '获得回馈' : '—'}</td>
                            </tr>
                          ))}
                          {!participants.data.list.length && (
                            <tr>
                              <td colSpan={4}>暂无参与记录</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <Pagination
                      variant="modal"
                      page={page}
                      totalPages={Math.ceil(participants.data.total / 20)}
                      onPageChange={setPage}
                      busy={participants.isFetching}
                      extraInfo={'共 ' + participants.data.total + ' 人'}
                    />
                  </>
                )}
              </div>
            )}
            {d.status === 'settled' &&
              fields([
                ['获奖地址', d.address ?? '地址不可用'],
                ['获奖地址持票', d.held + ' / ' + d.tickets + ' 份'],
                ['持票占比', d.sharePct == null ? '—' : d.sharePct + '%'],
                ['获奖凭证', d.ticketNumber],
                ['选中位置（从 1 开始）', d.position],
                ['随机数', d.randomValue],
                ['已发回馈（SPACE）', fmt(d.rewardAmount)],
                ['计入待销毁（SPACE）', fmt(d.burnAmount)],
                [
                  '随机数与选中位置',
                  d.indexMatches ? '记录一致' : '不一致，请核查',
                ],
                [
                  '凭证与持有人',
                  d.ticketMatches ? '记录一致' : '不一致，请核查',
                ],
              ])}
          </>
        )}
      </section>
    </div>
  )
}

export default function DonationPage() {
  const { token, profile } = useAdminOutlet()
  const enabled = profile.username === 'admin'
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [roundNo, setRoundNo] = useState('')
  const [address, setAddress] = useState('')
  const [filters, setFilters] = useState({ roundNo: '', address: '' })
  const [selected, setSelected] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 1800)
      return () => clearTimeout(timer)
    }
  }, [message])
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ['admin', 'donation'] }),
    client.invalidateQueries({ queryKey: ['admin', 'ecosystem'] }),
  ])
  const burnState = useQuery({
    queryKey: ['admin', 'ecosystem', 'burn-state'],
    queryFn: () => getContributionBurnState(token),
    enabled,
  })
  const overview = useQuery({
    queryKey: ['admin', 'donation', 'overview'],
    queryFn: () => getDonationAdminOverview(token),
    enabled,
  })
  const rounds = useQuery({
    queryKey: ['admin', 'donation', 'rounds', page, filters],
    queryFn: () =>
      getDonationRounds(token, page, filters.roundNo, filters.address),
    enabled,
  })
  const settle = useMutation({
    mutationFn: () => settleDonationRound(token),
    onSuccess: refresh,
  })
  if (!enabled)
    return (
      <section className="panel">
        <p>当前账号没有捐献生态管理权限。</p>
      </section>
    )
  const data = overview.data,
    r = data?.round,
    cfg = data?.config
  return (
    <div className="page-stack">
      <header className="page-titlebar">
        <div className="page-header">
          <p className="eyebrow">Ecosystem Management</p>
          <h1>生态管理</h1>
        </div>
        <div className="table-actions">
          <button
            className="secondary"
            onClick={() => void refresh()}
            disabled={overview.isFetching || rounds.isFetching || burnState.isFetching}
          >
            刷新数据
          </button>
          <button
            className="primary"
            disabled={settle.isPending}
            onClick={() => settle.mutate()}
          >
            {settle.isPending ? '检查中…' : '手动检查结算'}
          </button>
        </div>
      </header>
      <section className="panel">
        <div className="panel-head"><h2>贡献值销毁</h2><span>{burnState.isFetching ? '加载中…' : '全网统计'}</span></div>
        {burnState.error && <p className="status error">{burnState.error.message}</p>}
        {fields([
          ['全网待销毁贡献值', burnState.data ? formatAmount(burnState.data.pendingBurnContribution, { fractionDigits: 18 }) : '—'],
          ['最后变更时间（北京时间）', time(burnState.data?.updatedAt)],
        ])}
        <small>待销毁数量为已消耗的贡献值，尚未进行链上销毁。</small>
      </section>
      {overview.error && (
        <p className="status error">{overview.error.message}</p>
      )}
      {settle.error && <p className="status error">{settle.error.message}</p>}
      {settle.data && (
        <p role="status">
          {settle.data.round.roundNo}：
          {settle.data.status === 'settled'
            ? '已结算，发放 ' +
              fmt(settle.data.round.rewardPoolAmount) +
              ' SPACE'
            : settle.data.status === 'waiting_minimum'
              ? '未达门槛，已顺延'
              : '尚未到期'}
        </p>
      )}
      <section className="panel">
        <div className="panel-head">
          <h2>捐献当前轮次 {r?.roundNo}</h2>
          <span>
            {overview.isFetching
              ? '加载中…'
              : r
                ? status(r.status)
                : '暂无当前轮次'}
          </span>
        </div>
        {r && <p>计划结算：{time(r.scheduledAt)}（北京时间）</p>}
        {fields([
          ['本轮捐献（SPACE）', fmt(r?.totalSpaceAmount)],
          ['本轮回馈池（SPACE）', fmt(r?.rewardPoolAmount)],
          [
            '凭证 / 最低份数',
            r ? r.ticketCount + ' / ' + r.minTicketCount : '—',
          ],
          [
            '参与 / 最低人数',
            r ? r.participantCount + ' / ' + r.minParticipantCount : '—',
          ],
        ])}
        {r && (
          <small>
            {r.ticketCount < r.minTicketCount ||
            r.participantCount < r.minParticipantCount
              ? [
                  '距结算门槛：',
                  r.ticketCount < r.minTicketCount &&
                    '还差 ' + (r.minTicketCount - r.ticketCount) + ' 份凭证',
                  r.participantCount < r.minParticipantCount &&
                    '还差 ' +
                      (r.minParticipantCount - r.participantCount) +
                      ' 位参与者',
                ]
                  .filter(Boolean)
                  .join(' ')
              : '已满足人数和凭证门槛'}
          </small>
        )}
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>轮次列表</h2>
          <span>{rounds.isFetching ? '查询中…' : '点击轮次查看详情'}</span>
        </div>
        <form
          className="table-actions"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setFilters({
              roundNo: roundNo.trim(),
              address: address.trim().toLowerCase(),
            })
          }}
        >
          <input
            aria-label="轮次编号"
            placeholder="完整轮次编号"
            value={roundNo}
            onChange={(e) => setRoundNo(e.target.value)}
          />
          <input
            aria-label="获奖地址"
            placeholder="完整获奖地址"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <button className="secondary">查询</button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setPage(1)
              setAddress('')
              setRoundNo('')
              setFilters({ roundNo: '', address: '' })
            }}
          >
            重置
          </button>
        </form>
        {rounds.error && <p className="status error">{rounds.error.message}</p>}
        {rounds.data && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      '轮次',
                      '状态',
                      '结算时间（北京时间）',
                      '凭证数',
                      '参与人数',
                      '捐献 SPACE',
                      '回馈池 SPACE',
                      '已发 SPACE',
                      '计入待销毁 SPACE',
                      '获奖地址',
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rounds.data.list.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <button
                          className="secondary small"
                          onClick={() => setSelected(row.id)}
                        >
                          {row.roundNo}
                        </button>
                      </td>
                      <td>{status(row.status)}</td>
                      <td>
                        {time(row.settledAt ?? row.scheduledAt)}
                        {row.settledAt ? '' : '（计划）'}
                      </td>
                      <td>{row.ticketCount}</td>
                      <td>{row.participantCount}</td>
                      <td>{fmt(row.totalSpaceAmount)}</td>
                      <td>{fmt(row.rewardPoolAmount)}</td>
                      <td>
                        {row.status === 'settled' ? fmt(row.rewardAmount) : '—'}
                      </td>
                      <td>
                        {row.status === 'settled' ? fmt(row.burnAmount) : '—'}
                      </td>
                      <td>
                        {row.selectedAddress ? (
                          <button
                            className="secondary small"
                            title={row.selectedAddress}
                            onClick={async () =>
                              setMessage(
                                (await copy(row.selectedAddress!))
                                  ? '地址已复制'
                                  : '复制失败',
                              )
                            }
                          >
                            {row.selectedAddress.slice(0, 6)}…
                            {row.selectedAddress.slice(-4)}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                  {!rounds.data.list.length && (
                    <tr>
                      <td colSpan={10}>暂无匹配轮次</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={Math.ceil(rounds.data.total / 20)}
              onPageChange={setPage}
              busy={rounds.isFetching}
              extraInfo={'共 ' + rounds.data.total + ' 轮'}
            />
          </>
        )}
      </section>
      <section className="panel">
        <h2>累计数据（SPACE）</h2>
        {fields([
          ['累计捐献（含当前轮）', fmt(data?.totals?.donated)],
          ['累计已发回馈', fmt(data?.totals?.paid)],
          ['待处理销毁', fmt(data?.state?.pendingBurnSpace)],
          ['累计已处理销毁', fmt(data?.state?.totalProcessedBurnSpace)],
        ])}
      </section>
      <details className="panel">
        <summary>当前后台配置</summary>
        {cfg &&
          fields([
            ['捐献状态', cfg.enabled ? '开启' : '关闭'],
            ['每份价格', fmt(cfg.ticketPrice) + ' SPACE'],
            ['每 SPACE 贡献值', fmt(cfg.contributionPerSpace)],
            ['最低凭证', cfg.minTicketCount],
            ['最低人数', cfg.minParticipantCount],
            ['周期', cfg.intervalSeconds / 3600 + ' 小时'],
            ['回馈比例', cfg.rewardBp / 100 + '%'],
            ['做市商资格', fmt(cfg.marketMakerContributionPrice) + ' 贡献值'],
          ])}
      </details>
      {selected !== null && (
        <RoundDetail
          token={token}
          id={selected}
          close={() => setSelected(null)}
        />
      )}
      {message && (
        <div className="copy-toast" role="status">
          {message}
        </div>
      )}
    </div>
  )
}
