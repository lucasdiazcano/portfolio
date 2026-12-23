'use client';

import { useMemo, useState } from 'react';
import styles from './EngineDemos.module.css';

type Action = 'BUY' | 'SELL' | 'UNKNOWN';
type OrderType = 'MARKET' | 'LIMIT';
type RuleLevel = 'pass' | 'warn' | 'block';

type ParsedIntent = {
  raw: string;
  action: Action;
  quantity: number | null;
  symbol: string | null;
  orderType: OrderType;
  limitPrice: number | null;
  referencePrice: number | null;
  estimatedNotional: number | null;
  inReferenceTable: boolean;
};

type RuleCheck = {
  id: string;
  title: string;
  detail: string;
  level: RuleLevel;
};

type AuditEntry = {
  id: string;
  timestamp: string;
  kind: 'confirmed' | 'cancelled';
  summary: string;
  notional: string;
};

const REFERENCE_PRICES: Record<string, number> = {
  AAPL: 224.5,
  NVDA: 138.2,
  TSLA: 312.0,
  MSFT: 422.8,
  GGAL: 58.4,
  YPF: 34.1,
  SPY: 598.0,
  META: 585.0,
  AMZN: 205.5,
  GOOGL: 186.3,
};

const QTY_CAP = 50;
const NOTIONAL_CAP = 25000;

const PRESETS = {
  es: [
    'Comprar 10 AAPL límite 220',
    'Vender 4 NVDA a mercado',
    'Comprar 100 TSLA',
    'Comprar 25 MSFT límite 415',
  ],
  en: [
    'Buy 10 AAPL limit 220',
    'Sell 4 NVDA at market',
    'Buy 100 TSLA',
    'Buy 25 MSFT limit 415',
  ],
};

function parseOrderIntent(raw: string): ParsedIntent {
  const cleaned = raw.trim();
  const lower = cleaned.toLowerCase();

  let action: Action = 'UNKNOWN';
  if (/\b(comprar|compra|buy|long)\b/.test(lower)) action = 'BUY';
  else if (/\b(vender|venta|sell|short)\b/.test(lower)) action = 'SELL';

  const limitMatch = lower.match(/\b(?:l[ií]mite|limit|at|a|@)\s*\$?\s*(\d+(?:[.,]\d+)?)/);
  const marketMention = /\b(mercado|market)\b/.test(lower);
  let orderType: OrderType = 'MARKET';
  let limitPrice: number | null = null;

  if (!marketMention && /\b(?:l[ií]mite|limit|@)\b/.test(lower) && limitMatch) {
    orderType = 'LIMIT';
    limitPrice = Number(limitMatch[1].replace(',', '.'));
  }

  const qtyMatch = cleaned.match(/\b(\d+)\b/);
  const quantity = qtyMatch ? Number(qtyMatch[1]) : null;

  const stopWords = new Set([
    'BUY', 'SELL', 'LONG', 'SHORT', 'LIMIT', 'MARKET', 'AT', 'OF', 'ON', 'THE', 'FOR',
    'COMPRAR', 'COMPRA', 'VENDER', 'VENTA', 'LIMITE', 'MERCADO', 'DE', 'A', 'EN', 'EL', 'LA', 'UN', 'UNA',
  ]);
  const tokens = cleaned.toUpperCase().match(/\b[A-Z]{2,6}\b/g) ?? [];
  const symbol = tokens.find((tok) => !stopWords.has(tok)) ?? null;

  const inReferenceTable = Boolean(symbol && symbol in REFERENCE_PRICES);
  const referencePrice = symbol ? (REFERENCE_PRICES[symbol] ?? 100) : null;
  const effectivePrice = orderType === 'LIMIT' && limitPrice !== null ? limitPrice : referencePrice;
  const estimatedNotional = quantity !== null && effectivePrice !== null ? quantity * effectivePrice : null;

  return {
    raw: cleaned,
    action,
    quantity,
    symbol,
    orderType,
    limitPrice,
    referencePrice,
    estimatedNotional,
    inReferenceTable,
  };
}

function fmtUsd(value: number): string {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function WielDemo({ locale }: { locale: 'es' | 'en' }) {
  const es = locale === 'es';
  const [draft, setDraft] = useState(PRESETS[locale][0]);
  const [submitted, setSubmitted] = useState(PRESETS[locale][0]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const parsed = useMemo(() => parseOrderIntent(submitted), [submitted]);

  const rules = useMemo<RuleCheck[]>(() => {
    const symbolValid = Boolean(parsed.symbol && /^[A-Z]{2,6}$/.test(parsed.symbol));
    const symbolCheck: RuleCheck = !symbolValid
      ? {
          id: 'symbol',
          title: es ? 'Símbolo válido' : 'Symbol Valid',
          detail: es ? 'No se detectó un ticker (ej. AAPL, NVDA, MSFT).' : 'No valid ticker detected (e.g. AAPL, NVDA, MSFT).',
          level: 'block',
        }
      : parsed.inReferenceTable
        ? {
            id: 'symbol',
            title: es ? 'Símbolo válido' : 'Symbol Valid',
            detail: `${parsed.symbol} · ref ${fmtUsd(parsed.referencePrice ?? 0)}`,
            level: 'pass',
          }
        : {
            id: 'symbol',
            title: es ? 'Símbolo válido' : 'Symbol Valid',
            detail: es
              ? `${parsed.symbol} fuera de tabla local; precio estimado $100.00`
              : `${parsed.symbol} not in local ref table; estimated $100.00`,
            level: 'warn',
          };

    const actionOk = parsed.action !== 'UNKNOWN';
    const qtyOk = parsed.quantity !== null && parsed.quantity > 0;
    const qtyLevel: RuleLevel = !actionOk || !qtyOk ? 'block' : parsed.quantity! <= QTY_CAP ? 'pass' : 'block';
    const qtyCheck: RuleCheck = {
      id: 'qty',
      title: es ? `Tope de cantidad (≤ ${QTY_CAP})` : `Quantity Cap (≤ ${QTY_CAP})`,
      detail: !qtyOk
        ? es ? 'Falta una cantidad entera positiva.' : 'Missing positive integer quantity.'
        : !actionOk
          ? es ? 'Indicá comprar/vender (buy/sell).' : 'Specify buy/sell action.'
          : parsed.quantity! <= QTY_CAP
            ? `${parsed.quantity} ≤ ${QTY_CAP} ${es ? 'unidades' : 'shares'}`
            : `${parsed.quantity} > ${QTY_CAP} ${es ? 'supera el tope de simulación' : 'exceeds simulation cap'}`,
      level: qtyLevel,
    };

    const notional = parsed.estimatedNotional;
    const notionalLevel: RuleLevel =
      notional === null ? 'block' : notional <= NOTIONAL_CAP ? 'pass' : 'block';
    const notionalCheck: RuleCheck = {
      id: 'notional',
      title: es ? 'Tope nocional (≤ $25,000)' : 'Notional Cap (≤ $25,000)',
      detail:
        notional === null
          ? es ? 'Sin nocional calculable.' : 'Unable to compute notional.'
          : notional <= NOTIONAL_CAP
            ? `${fmtUsd(notional)} ≤ ${fmtUsd(NOTIONAL_CAP)}`
            : `${fmtUsd(notional)} > ${fmtUsd(NOTIONAL_CAP)} (${es ? 'bloqueado' : 'blocked'})`,
      level: notionalLevel,
    };

    const gateCheck: RuleCheck = {
      id: 'gate',
      title: es ? 'Confirmación humana explícita' : 'Explicit Human Gate',
      detail: es
        ? 'Nunca se ejecuta automático; requiere acción manual abajo.'
        : 'Never auto-executed; requires manual action below.',
      level: 'warn',
    };

    return [symbolCheck, qtyCheck, notionalCheck, gateCheck];
  }, [es, parsed]);

  const hasBlock = rules.some((r) => r.level === 'block');

  const applyPreset = (text: string) => {
    setDraft(text);
    setSubmitted(text);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(draft);
  };

  const appendAudit = (kind: 'confirmed' | 'cancelled') => {
    const now = new Date().toISOString().slice(11, 19) + ' UTC';
    const summary = `${parsed.action} ${parsed.quantity ?? '?'} ${parsed.symbol ?? '?'} · ${parsed.orderType}${
      parsed.orderType === 'LIMIT' && parsed.limitPrice !== null ? ` @ ${fmtUsd(parsed.limitPrice)}` : ''
    }`;
    setAudit((prev) => [
      {
        id: `${Date.now()}-${prev.length}`,
        timestamp: now,
        kind,
        summary,
        notional: parsed.estimatedNotional !== null ? fmtUsd(parsed.estimatedNotional) : '—',
      },
      ...prev.slice(0, 7),
    ]);
  };

  const levelBadgeClass = (level: RuleLevel) =>
    level === 'pass' ? styles.statusVerified : level === 'warn' ? styles.statusWarn : styles.statusBlock;

  const levelLabel = (level: RuleLevel) => {
    if (level === 'pass') return es ? 'PASS' : 'PASS';
    if (level === 'warn') return es ? 'WARN' : 'WARN';
    return es ? 'BLOCK' : 'BLOCK';
  };

  return (
    <div className={styles.shell} role="region" aria-label={es ? 'Simulador determinista Wiel' : 'Wiel deterministic paper simulator'}>
      <div className={styles.topBar}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>02 / Wiel · Dragonfly</p>
          <h3>{es ? 'Intención → Reglas Deterministas → Confirmación' : 'Intent → Deterministic Rules → Confirmation'}</h3>
        </div>
        <span className={`${styles.badge} ${styles.badgeSignal}`}>
          <span className={styles.badgeDot} aria-hidden="true" />
          {es ? 'SIMULACIÓN LOCAL · SIN DINERO REAL' : 'LOCAL PAPER SIM · ZERO REAL ORDERS'}
        </span>
      </div>

      <div className={styles.chipRow} role="group" aria-label={es ? 'Ejemplos rápidos' : 'Quick presets'}>
        {PRESETS[locale].map((preset) => (
          <button
            key={preset}
            type="button"
            className={styles.presetChip}
            onClick={() => applyPreset(preset)}
          >
            {preset}
          </button>
        ))}
      </div>

      <form className={styles.inputForm} onSubmit={handleSubmit}>
        <label htmlFor="wiel-intent-input" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
          {es ? 'Instrucción de orden simulada' : 'Simulated order instruction'}
        </label>
        <input
          id="wiel-intent-input"
          type="text"
          className={styles.intentInput}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={es ? 'Ej: Comprar 10 AAPL límite 220' : 'e.g. Buy 10 AAPL limit 220'}
          autoComplete="off"
        />
        <button type="submit" className={`${styles.actionBtn} ${styles.actionPrimary}`}>
          {es ? 'Evaluar intención' : 'Parse intent'}
        </button>
      </form>

      <div className={styles.wielGrid}>
        <div className={styles.inspectorCard} aria-live="polite">
          <p className={styles.eyebrow}>{es ? 'INTENCIÓN EXTRAÍDA (PARSER PURO)' : 'EXTRACTED INTENT (PURE PARSER)'}</p>
          <h4>{parsed.raw || '—'}</h4>
          <dl className={styles.kvList}>
            <div>
              <dt>Action</dt>
              <dd>{parsed.action}</dd>
            </div>
            <div>
              <dt>Quantity</dt>
              <dd>{parsed.quantity ?? '—'}</dd>
            </div>
            <div>
              <dt>Symbol</dt>
              <dd>{parsed.symbol ?? '—'}</dd>
            </div>
            <div>
              <dt>Order Type</dt>
              <dd>{parsed.orderType}</dd>
            </div>
            <div>
              <dt>Limit Price</dt>
              <dd>{parsed.limitPrice !== null ? fmtUsd(parsed.limitPrice) : '—'}</dd>
            </div>
            <div>
              <dt>{es ? 'Nocional est.' : 'Est. Notional'}</dt>
              <dd>{parsed.estimatedNotional !== null ? fmtUsd(parsed.estimatedNotional) : '—'}</dd>
            </div>
          </dl>

          <div className={styles.gateActions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionSignal}`}
              disabled={hasBlock}
              onClick={() => appendAudit('confirmed')}
            >
              {es ? 'Confirmar orden simulada' : 'Confirm Simulated Order'}
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => appendAudit('cancelled')}
            >
              {es ? 'Cancelar' : 'Cancel'}
            </button>
          </div>
        </div>

        <div className={styles.inspectorCard}>
          <p className={styles.eyebrow}>{es ? 'EVALUACIÓN DETERMINISTA DE REGLAS' : 'DETERMINISTIC RULE EVALUATION'}</p>
          <ul className={styles.ruleList}>
            {rules.map((rule) => (
              <li key={rule.id} className={styles.ruleItem}>
                <div>
                  <strong>{rule.title}</strong>
                  <span>{rule.detail}</span>
                </div>
                <span className={`${styles.statusPill} ${levelBadgeClass(rule.level)}`}>
                  {levelLabel(rule.level)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={styles.auditLog} aria-live="polite">
        <p className={styles.eyebrow}>
          {es ? 'REGISTRO LOCAL DE AUDITORÍA' : 'LOCAL AUDIT LOG'} ({audit.length})
        </p>
        {audit.length === 0 ? (
          <p className={styles.auditEmpty}>
            {es
              ? 'Sin eventos todavía. Confirmá o cancelá la orden simulada para registrar un asiento local.'
              : 'No events yet. Confirm or cancel the simulated order to append a local audit entry.'}
          </p>
        ) : (
          <ul className={styles.auditList}>
            {audit.map((entry) => (
              <li key={entry.id} className={styles.auditEntry} data-kind={entry.kind}>
                <span>{entry.timestamp}</span>
                <strong>{entry.kind === 'confirmed' ? (es ? 'SIM CONFIRMADA' : 'SIM CONFIRMED') : (es ? 'CANCELADA' : 'CANCELLED')}</strong>
                <span>{entry.summary}</span>
                <span>{entry.notional}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
