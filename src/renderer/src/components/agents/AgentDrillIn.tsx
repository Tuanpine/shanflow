// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { workflowDrillId } from '../../store/helpers'
import { workflowAgentDrillIndex } from '../../store/workflow-agent-drill'
import { ThreadEngineContext, useSessionEngine } from '../thread/thread-engine'
import { WorkflowMonitor } from './WorkflowMonitor'

export function WorkflowDrill({ runId }: { runId: string }) {
  const agentIndex = useStore((s) => workflowAgentDrillIndex(s.agentStack[s.agentStack.length - 1]))
  const closeAgent = useStore((s) => s.closeAgent)
  const sessionId = useStore((s) => s.activeId ?? '')
  const engine = useSessionEngine(sessionId)
  return (
    <ThreadEngineContext.Provider value={{ sessionId, engine }}>
      <WorkflowMonitor key={runId} taskId={runId} agentIndex={agentIndex} onClose={closeAgent} />
    </ThreadEngineContext.Provider>
  )
}

export function AgentDrillIn() {
  const runId = useStore(workflowDrillId)
  const full = useStore((s) => s.workflowFull)
  return runId && full ? <WorkflowDrill runId={runId} /> : null
}
