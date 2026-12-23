import APP_CONFIG from '@/config/app';
import { post } from './http/client';

export interface LlmAnalyzeResult {
  module: string;
  title?: string;
  text: string;
  model?: string;
  source?: string;
}

export interface RestrictedCheckResult {
  blocked: boolean;
  matches: Array<{ key: string; name: string; category: string; matchedBy: string }>;
}

function analyzeStepContext(payload: {
  module: string;
  context: Record<string, unknown>;
  previousText?: string;
}): Promise<LlmAnalyzeResult> {
  return post<LlmAnalyzeResult>(`${APP_CONFIG.apiPrefix}/llm/analyze-context`, payload);
}

function followupContext(payload: {
  module: string;
  question: string;
  context: Record<string, unknown>;
  previousText?: string;
}): Promise<LlmAnalyzeResult> {
  return post<LlmAnalyzeResult>(`${APP_CONFIG.apiPrefix}/llm/followup-context`, payload);
}

function checkRestricted(payload: Record<string, unknown>): Promise<RestrictedCheckResult> {
  return post<RestrictedCheckResult>(`${APP_CONFIG.apiPrefix}/chem/restricted-check`, payload);
}

export { analyzeStepContext, followupContext, checkRestricted };
