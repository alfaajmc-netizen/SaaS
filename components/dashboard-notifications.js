'use client'

import { useState } from 'react'

function notificationTitle(kind) {
  if (kind === 'warning') return 'Advertência da plataforma'
  if (kind === 'unblocked') return 'Conta reativada'
  if (kind === 'blocked') return 'Aviso da plataforma'
  return 'Notificação'
}

export default function DashboardNotifications({ notifications, onMark, onDelete, onMarkAll }) {
  const [busyId, setBusyId] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const unreadCount = notifications.filter(item => !item.read_at).length

  async function markNotification(item) {
    setBusyId(item.id)
    await onMark(item.id, !item.read_at)
    setBusyId('')
  }

  async function removeNotification(item) {
    setBusyId(item.id)
    await onDelete(item.id)
    setBusyId('')
  }

  async function markAll() {
    setMarkingAll(true)
    await onMarkAll()
    setMarkingAll(false)
  }

  return <section className="card notification-panel" aria-labelledby="notification-heading">
    <div className="notification-heading">
      <div>
        <span className="notification-kicker">Centro de atividade</span>
        <h3 id="notification-heading">Notificações</h3>
        <p>{unreadCount ? `${unreadCount} por ler` : 'Está tudo em dia'}</p>
      </div>
      {unreadCount > 0 && <button type="button" className="g s" onClick={markAll} disabled={markingAll}>
        {markingAll ? 'A atualizar…' : 'Marcar todas como lidas'}
      </button>}
    </div>

    {notifications.length === 0 ? <div className="notification-empty">
      <span className="notification-empty-mark" aria-hidden="true">✓</span>
      <b>Sem notificações</b>
      <p>Os avisos importantes da plataforma vão aparecer aqui.</p>
    </div> : <div className="notification-list">
      {notifications.map(item => <article className={`notification-item${item.read_at ? ' is-read' : ' is-unread'}`} key={item.id}>
        <div className="notification-copy">
          <div className="notification-title-line">
            {!item.read_at && <span className="notification-unread-dot" aria-label="Por ler" />}
            <b>{notificationTitle(item.kind)}</b>
          </div>
          <p>{item.message}</p>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('pt-PT')}</time>
        </div>
        <div className="notification-actions">
          <button type="button" className="g s" disabled={busyId === item.id} onClick={() => markNotification(item)}>
            {item.read_at ? 'Marcar como não lida' : 'Marcar como lida'}
          </button>
          <button type="button" className="g s notification-delete" disabled={busyId === item.id} onClick={() => removeNotification(item)} aria-label={`Eliminar notificação: ${notificationTitle(item.kind)}`}>
            Eliminar
          </button>
        </div>
      </article>)}
    </div>}
  </section>
}
