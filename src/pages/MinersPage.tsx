import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import {
  createAdminMiner,
  distributeMinerRewards,
  updateAdminMiner,
  type AdminMiner,
  type CreateMinerPayload,
  type UpdateMinerPayload,
} from '../api'
import { MinerModal } from '../components/miners/MinerModal'
import { MinerTable } from '../components/miners/MinerTable'
import { useAdminMinersQuery } from '../hooks/useAdminData'
import { useAdminOutlet } from '../hooks/useAdminOutlet'
import { formatTime } from '../lib/format'

type ModalState =
  | {
      mode: 'create'
      miner: null
    }
  | {
      mode: 'edit'
      miner: AdminMiner
    }
  | null

export function MinersPage() {
  const { token, profile } = useAdminOutlet()
  const [modalState, setModalState] = useState<ModalState>(null)
  const [distributionOpen, setDistributionOpen] = useState(false)
  const [distributionConfirm, setDistributionConfirm] = useState('')

  const minersQuery = useAdminMinersQuery(token, Boolean(token))
  const miners = minersQuery.data ?? []
  const purchasableCount = miners.filter((miner) => miner.isPurchasable).length

  const saveMinerMutation = useMutation({
    mutationFn: async (payload: CreateMinerPayload | UpdateMinerPayload) => {
      if (modalState?.mode === 'edit') {
        return updateAdminMiner(token, modalState.miner.id, payload as UpdateMinerPayload)
      }

      return createAdminMiner(token, payload as CreateMinerPayload)
    },
    onSuccess: async () => {
      await minersQuery.refetch()
      setModalState(null)
    },
  })

  const distributionMutation = useMutation({
    mutationFn: () => distributeMinerRewards(token),
    onSuccess: () => {
      setDistributionOpen(false)
      setDistributionConfirm('')
    },
  })

  return (
    <div className="page-stack">
      <header className="page-titlebar">
        <div className="page-header">
          <p className="eyebrow">Miner Management</p>
          <h1>矿机管理</h1>
        </div>
        <div className="button-row">
          {profile.username === 'admin' && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                distributionMutation.reset()
                setDistributionConfirm('')
                setDistributionOpen(true)
              }}
            >
              手动发放奖励
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => {
              saveMinerMutation.reset()
              setModalState({ mode: 'create', miner: null })
            }}
          >
            新增矿机
          </button>
        </div>
      </header>

      <section className="summary-row">
        <div className="summary-card">
          <span>矿机类型</span>
          <strong>{miners.length}</strong>
        </div>
        <div className="summary-card">
          <span>可购买</span>
          <strong>{purchasableCount}</strong>
        </div>
      </section>

      {minersQuery.error ? <p className="status error">{minersQuery.error.message}</p> : null}
      {distributionMutation.data && (
        <p className="status success">
          奖励发放完成：付费矿机延长 {distributionMutation.data.extendedMinerCount} 台，免费矿机延长{' '}
          {distributionMutation.data.extendedFreeMinerCount} 台，耗时 {distributionMutation.data.durationMs}ms，执行{' '}
          {distributionMutation.data.attempts} 次，完成时间 {formatTime(distributionMutation.data.completedAt)}。
        </p>
      )}

      <MinerTable
        miners={miners}
        busy={minersQuery.isFetching}
        onEdit={(miner) => {
          saveMinerMutation.reset()
          setModalState({ mode: 'edit', miner })
        }}
      />

      <MinerModal
        key={modalState?.mode === 'edit' ? modalState.miner.id : modalState?.mode ?? 'closed'}
        open={Boolean(modalState)}
        miner={modalState?.miner ?? null}
        busy={saveMinerMutation.isPending}
        error={saveMinerMutation.error?.message}
        onClose={() => {
          setModalState(null)
          saveMinerMutation.reset()
        }}
        onSubmit={(payload) => saveMinerMutation.mutate(payload)}
      />

      {distributionOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => { if (!distributionMutation.isPending) setDistributionOpen(false) }}>
          <section className="modal-panel modal-panel-sm" role="dialog" aria-modal="true" aria-labelledby="reward-distribution-title" onMouseDown={(event) => event.stopPropagation()}>
            <header className="modal-header">
              <div>
                <p className="eyebrow">Reward Distribution</p>
                <h2 id="reward-distribution-title">手动发放矿机奖励</h2>
              </div>
              <button type="button" className="secondary" disabled={distributionMutation.isPending} onClick={() => setDistributionOpen(false)}>关闭</button>
            </header>
            <div className="detail-section edit-level-form">
              <p className="status warning">
                将立即结算截至当前时间的付费矿机奖励、团队奖励和免费矿机产出，并延长已到期但未出局的矿机周期。该操作可能持续数秒。
              </p>
              <div className="field compact field-editable">
                <label htmlFor="reward-distribution-confirm">请输入“确认发放”</label>
                <input id="reward-distribution-confirm" value={distributionConfirm} disabled={distributionMutation.isPending} onChange={(event) => setDistributionConfirm(event.target.value)} />
              </div>
              {distributionMutation.error && <p className="status error">{distributionMutation.error.message}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary" disabled={distributionMutation.isPending} onClick={() => setDistributionOpen(false)}>取消</button>
                <button type="button" className="danger" disabled={distributionMutation.isPending || distributionConfirm !== '确认发放'} onClick={() => distributionMutation.mutate()}>
                  {distributionMutation.isPending ? '发放中...' : '确认发放'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
