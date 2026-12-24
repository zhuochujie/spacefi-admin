import { useState, type FormEvent } from 'react'
import type { AdminConfigItem } from '../../api'
import { formatDividendBp } from '../../lib/dividends'
import { formatAmount } from '../../lib/format'

type ConfigModalProps = {
  open: boolean
  config: AdminConfigItem | null
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (value: string) => void
}

export function ConfigModal({
  open,
  config,
  busy,
  error,
  onClose,
  onSubmit,
}: ConfigModalProps) {
  const [value, setValue] = useState(config?.value ?? '')
  const [localError, setLocalError] = useState('')

  if (!open || !config) return null
  function formatSecondsAsDays(nextValue: string) {
    const days = Number(nextValue) / 86400
    return `${days.toFixed(2).replace(/\.?0+$/, '')}天`
  }

  function formatShanghaiDateTimeInput(nextValue: string) {
    const timestamp = Number(nextValue)
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) return ''
    return new Date((timestamp + 8 * 60 * 60) * 1000)
      .toISOString()
      .slice(0, 16)
  }

  const isWeiConfig = config.key.endsWith('WEI') || config.key === 'CONTRIBUTION_ACCELERATION_RATIO'
  const isBpConfig = config.key.endsWith('BP')
  const isSecondsConfig = config.key.endsWith('SECONDS')
  const isTimestampConfig = config.key === 'BUYBACK_PUBLIC_MAKER_TRADES_START_AT'
  const isBooleanConfig = config.key === 'FREE_MINER_CAN_INVITE' || config.key === 'BUYBACK_ENABLED' || config.key === 'BUYBACK_MAKER_FEE_SUBSIDY_ENABLED'
  const isNumericValue = /^\d+$/.test(value.trim())
  const readableValue = isWeiConfig && isNumericValue
    ? formatAmount(value.trim(), config.key === 'CONTRIBUTION_ACCELERATION_RATIO' ? { fractionDigits: 18 } : { display: true })
    : '-'
  const readableBp = isBpConfig && isNumericValue ? formatDividendBp(Number(value.trim())) : '-'
  const readableDays = isSecondsConfig && isNumericValue ? formatSecondsAsDays(value.trim()) : '-'
  const readableTimestamp = isTimestampConfig && isNumericValue
    ? new Date(Number(value.trim()) * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
    : '-'
  const nextValue = value.trim()
  const hasChanges = nextValue !== config.value.trim()
  const isValidValue = isBooleanConfig
      ? ['0', '1'].includes(nextValue)
      : isNumericValue
  const canSubmit = isValidValue && hasChanges && !busy

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError('')

    if (!isValidValue) {
      if (isBooleanConfig) {
        setLocalError('该配置只能填写 1 或 0。')
        return
      }

      setLocalError('配置值必须是非负整数字符串。')
      return
    }

    if (!hasChanges) return

    onSubmit(nextValue)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal-panel modal-panel-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="config-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <p className="eyebrow">Config</p>
            <h2 id="config-modal-title">修改配置</h2>
          </div>
          <button type="button" className="secondary" onClick={onClose}>
            关闭
          </button>
        </header>

        <form className="detail-section edit-level-form" onSubmit={handleSubmit}>
          <div className="dividend-form-grid">
            <div className="field compact">
              <label>Key</label>
              <div className="readonly-value">{config.key}</div>
            </div>
            <div className="field compact field-editable">
              <label htmlFor="config-value">配置值</label>
              <input
                id="config-value"
                type={isTimestampConfig ? 'datetime-local' : 'text'}
                inputMode={isTimestampConfig ? undefined : 'numeric'}
                value={isTimestampConfig ? formatShanghaiDateTimeInput(value) : value}
                onChange={(event) => {
                  if (!isTimestampConfig) {
                    setValue(event.target.value)
                    return
                  }
                  const nextValue = event.target.value
                  setValue(nextValue ? String(Math.floor(new Date(`${nextValue}:00+08:00`).getTime() / 1000)) : '')
                }}
                placeholder={isTimestampConfig ? '请选择起始时间' : '请输入非负整数'}
              />
              {isWeiConfig ? <span className="field-hint">对应数量：{readableValue}</span> : null}
              {isBpConfig ? <span className="field-hint">对应比例：{readableBp}</span> : null}
              {isSecondsConfig ? <span className="field-hint">对应天数：{readableDays}</span> : null}
              {isTimestampConfig ? <span className="field-hint">北京时间：{readableTimestamp}</span> : null}
              {isBooleanConfig ? <span className="field-hint">1 表示开启，0 表示关闭。</span> : null}
            </div>
            <div className="field compact config-desc-field">
              <label>说明</label>
              <div className="readonly-value">{config.desc}</div>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="secondary" onClick={onClose} disabled={busy}>
              取消
            </button>
            <button type="submit" className="primary" disabled={!canSubmit}>
              {busy ? '保存中...' : '保存'}
            </button>
          </div>

          {(localError || error) && <p className="status error">{localError || error}</p>}
        </form>
      </section>
    </div>
  )
}
