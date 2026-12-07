import type { ReimbursementRecord, ReimbursementType } from '@/types/reimbursement'
import { formatDatePtBR } from '@/lib/calculator'

export function getCurrentBrazilPeriod(): {
  year: number
  month: number
  period: string
  monthLabel: string
} {
  // Use Intl.DateTimeFormat with timeZone 'America/Sao_Paulo'
  const now = new Date()
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  })
  const parts = formatter.formatToParts(now)
  const yearPart = parts.find((p) => p.type === 'year')?.value || String(now.getFullYear())
  const monthPart =
    parts.find((p) => p.type === 'month')?.value || String(now.getMonth() + 1).padStart(2, '0')

  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  const monthIndex = parseInt(monthPart, 10) - 1
  const monthLabel = `${monthNames[monthIndex] || monthPart}/${yearPart}`

  return {
    year: parseInt(yearPart, 10),
    month: parseInt(monthPart, 10),
    period: `${yearPart}-${monthPart}`,
    monthLabel,
  }
}

export function formatPeriodDisplay(
  period?: string,
  year?: number,
  type?: ReimbursementType,
): string {
  if (period) {
    if (period.includes('-')) {
      const [y, m] = period.split('-')
      const monthNames = [
        'Jan',
        'Fev',
        'Mar',
        'Abr',
        'Mai',
        'Jun',
        'Jul',
        'Ago',
        'Set',
        'Out',
        'Nov',
        'Dez',
      ]
      const idx = parseInt(m, 10) - 1
      const label = monthNames[idx] || m
      return `${label}/${y}`
    }
    return `Ano ${period}`
  }
  if (year) {
    return `Ano ${year}`
  }
  return type === 'mensal' ? 'Mensal' : 'Anual'
}

function escapeCsvField(val: any): string {
  if (val === null || val === undefined) return '""'
  const str = String(val).replace(/"/g, '""')
  return `"${str}"`
}

export function exportReimbursementsToCsv(
  records: ReimbursementRecord[],
  filename = 'historico-reembolsos.csv',
): void {
  // UTF-8 BOM so Excel opens it with correct Brazilian Portuguese accents and symbols
  const BOM = '\uFEFF'

  const headers = [
    'Data de Criação',
    'Data_Quitacao',
    'Tipo',
    'Parcela',
    'Ano',
    'Período',
    'Executivo / Usuário',
    'E-mail',
    'Salário Base (R$)',
    'Dias de Férias Gozados',
    'Valor das Férias (R$)',
    '1/3 Constitucional de Férias (R$)',
    'Abono Pecuniário (Dias)',
    'Valor do Abono (R$)',
    '1/3 do Abono (R$)',
    'Dissídio (R$)',
    'Valor Total (R$)',
    'Valor Pago (R$)',
    'Saldo a Receber (R$)',
    'Status',
    'Memória de Cálculo',
  ]

  const rows = records.map((r) => {
    const dataCriacao = formatDatePtBR(r.created)
    const dataQuitacao = r.payment_date ? formatDatePtBR(r.payment_date) : '-'
    const tipo = r.type === 'decimo' ? '13º Salário' : r.type === 'mensal' ? 'Mensal' : 'Anual'
    const parcela = r.type === 'decimo' ? (Number(r.installment) === 2 ? '2ª' : '1ª') : '-'
    const ano = r.reference_year ? String(r.reference_year) : '-'
    const periodo = r.reference_period || (r.reference_year ? String(r.reference_year) : '-')
    const usuario = r.expand?.user?.name || 'Executivo'
    const email = r.expand?.user?.email || '-'
    const baseVal = Number(r.base_salary || 0)
    const salarioBase = baseVal.toFixed(2).replace('.', ',')

    const diasFeriasNum =
      r.type === 'anual' && r.vacation_days !== undefined && r.vacation_days !== null
        ? Number(r.vacation_days)
        : r.type === 'anual'
          ? 30
          : 0
    const diasFeriasStr = r.type === 'anual' ? String(diasFeriasNum) : '-'

    // Proporcionalidade exata para cálculo dos componentes
    const valorFeriasNum = r.type === 'anual' ? (baseVal / 30) * diasFeriasNum : 0
    const valorFeriasStr = r.type === 'anual' ? valorFeriasNum.toFixed(2).replace('.', ',') : '-'

    const tercoFeriasNum = r.type === 'anual' && r.includes_terco !== false ? valorFeriasNum / 3 : 0
    const tercoFeriasStr = r.type === 'anual' ? tercoFeriasNum.toFixed(2).replace('.', ',') : '-'

    const abonoSim = Boolean(r.includes_abono)
    const diasAbonoNum = r.type === 'anual' && abonoSim ? 10 : 0
    const abonoStr = r.type === 'anual' ? (abonoSim ? 'Sim (10 dias)' : 'Não') : '-'

    const valorAbonoNum = r.type === 'anual' ? (baseVal / 30) * diasAbonoNum : 0
    const valorAbonoStr = r.type === 'anual' ? valorAbonoNum.toFixed(2).replace('.', ',') : '-'

    const tercoAbonoNum = r.type === 'anual' ? valorAbonoNum / 3 : 0
    const tercoAbonoStr = r.type === 'anual' ? tercoAbonoNum.toFixed(2).replace('.', ',') : '-'

    const dissidio = Number(r.dissidio_amount || 0)
      .toFixed(2)
      .replace('.', ',')
    const total = Number(r.total_amount || 0)
      .toFixed(2)
      .replace('.', ',')
    const pago = Number(r.amount_paid || 0)
      .toFixed(2)
      .replace('.', ',')
    const saldo = Math.max(0, Number(r.total_amount || 0) - Number(r.amount_paid || 0))
      .toFixed(2)
      .replace('.', ',')
    const status =
      r.status === 'paid' ? 'Pago' : r.status === 'partial' ? 'Pagamento Parcial' : 'Pendente'

    // Para 13º, colunas de férias/abono/dissídio não se aplicam
    const isDecimo = r.type === 'decimo'
    const feriasCols = isDecimo
      ? ['-', '-', '-', '-', '-', '-']
      : [diasFeriasStr, valorFeriasStr, tercoFeriasStr, abonoStr, valorAbonoStr, tercoAbonoStr]
    const dissidioStr = isDecimo ? '-' : dissidio

    // Memória de cálculo por tipo de lançamento
    const memoria = isDecimo
      ? 'Parcela = Salário Base ÷ 2 (50%)'
      : r.type === 'anual'
        ? `Férias: (${salarioBase} ÷ 30) × ${diasFeriasStr} + 1/3${
            abonoSim ? ' + Abono: (Salário ÷ 30) × 10 + 1/3' : ''
          }${Number(r.dissidio_amount || 0) > 0 ? ' + Dissídio' : ''}`
        : 'Salário Mensal'
    const memoriaStr = memoria.replace(/\r?\n/g, ' ')

    return [
      escapeCsvField(dataCriacao),
      escapeCsvField(dataQuitacao),
      escapeCsvField(tipo),
      escapeCsvField(parcela),
      escapeCsvField(ano),
      escapeCsvField(periodo),
      escapeCsvField(usuario),
      escapeCsvField(email),
      escapeCsvField(salarioBase),
      ...feriasCols.map((v) => escapeCsvField(v)),
      escapeCsvField(dissidioStr),
      escapeCsvField(total),
      escapeCsvField(pago),
      escapeCsvField(saldo),
      escapeCsvField(status),
      escapeCsvField(memoriaStr),
    ].join(';')
  })

  const csvContent = BOM + [headers.map(escapeCsvField).join(';'), ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
