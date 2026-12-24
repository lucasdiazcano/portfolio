import {rules,prices,quantityCap,notionalCap,type Intent,type Replay} from './wielReplay';

export type SignalState='passed'|'blocked'|'pending'|'waiting'|'matched'|'closed'|'idle';
export type SignalStage={key:'intent'|'policy'|'human'|'market';state:SignalState;reached:boolean;value:string;detail:string};
const money=(n:number)=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function deriveSignal(intent:Intent|null,replay:Replay|null,dirty:boolean,es:boolean){
 const t=(a:string,b:string)=>es?a:b;
 const gates=rules(intent),valid=gates.syntax&&gates.quantity&&gates.notional;
 const n=intent?intent.quantity*(intent.limit??prices[intent.symbol]):null;
 const intentState=!!intent;
 const market=replay?.status;
 const stage:SignalStage[]=[
  {key:'intent',state:intentState?'passed':'blocked',reached:true,
   value:intent?`${intent.side} · ${intent.quantity} ${intent.symbol}`:t('No interpretada','Unparsed'),
   detail:intent?`${intent.limit===null?t('Tipo: mercado','Type: market'):t('Límite: ','Limit: ')+money(intent.limit)}. ${t('Se muestra la última instrucción evaluada.','Showing the last evaluated instruction.')}`:t('No se pudo extraer una orden del texto evaluado.','No order could be parsed from the evaluated text.')},
  {key:'policy',state:!intentState?'idle':valid?'passed':'blocked',reached:intentState,
   value:!intentState?t('Sin entrada','No input'):valid?t('3 de 3 válidas','3 of 3 pass'):t('Regla rechazada','Policy rejected'),
   detail:!intentState?t('La evaluación requiere una instrucción válida.','Evaluation requires a valid instruction.'):t('Cantidad ','Quantity ')+intent!.quantity+' / '+quantityCap+' · '+t('Nocional ','Notional ')+money(n!)+' / '+money(notionalCap)+'.'},
  {key:'human',state:!valid?'idle':replay?'passed':'pending',reached:valid,
   value:!valid?t('Sin acceso','Not reached'):replay?t('Confirmada','Confirmed'):dirty?t('Evaluá el texto','Evaluate draft'):t('Tu confirmación','Your confirmation'),
   detail:replay?t('La confirmación es local; no se envió ninguna orden.','Confirmation is local; no order was sent.'):dirty?t('El borrador cambió. Evaluá el texto antes de confirmar.','Draft changed. Evaluate it before confirming.'):valid?t('La regla no sustituye tu aprobación. Confirmá para iniciar el ensayo.','The rule does not replace your approval. Confirm to start the trial.'):t('No se permite confirmar una instrucción bloqueada.','A blocked instruction cannot be confirmed.')},
  {key:'market',state:market==='filled'?'matched':market==='waiting'?'waiting':market?'closed':'idle',reached:!!replay,
   value:market==='filled'?money(replay!.fill!):market==='waiting'?t('Esperando cierre','Waiting for close'):market==='cancelled'?t('Cancelada','Cancelled'):market==='expired'?t('Sin coincidencia','No match'):t('Sin ensayo','No trial'),
   detail:market==='filled'?t('Coincidencia simulada en la vela ','Simulated match on candle ')+(replay!.tick+1)+'. '+t('No es una ejecución real.','Not a live execution.'):market==='waiting'?t('Vela ','Candle ')+(replay!.tick+1)+'. '+t('Se compara únicamente el precio de cierre con el límite.','Only the close is compared with the limit.'):market==='cancelled'?t('Cancelación local: estado terminal.','Local cancellation: terminal state.'):market==='expired'?t('La última vela no alcanzó el límite.','The final candle did not meet the limit.'):t('El simulador comienza después de una confirmación válida.','Replay starts after a valid confirmation.')}
 ];
 const active=!intentState?0:!valid?1:!replay?2:3;
 const links=[intentState,valid,!!replay] as const;
 return {stage,active,links};
}
