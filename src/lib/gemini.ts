import { GoogleGenerativeAI } from '@google/generative-ai'

// Tried in this order. Google's models are sometimes overloaded (503) or hang, so
// there is a backup, and each gets a second try while time remains.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
const TRIES = [...MODELS, ...MODELS]
const MIN_TRY_MS = 3000 // not worth starting a request with less time than this

// Bad request or bad/blocked key: another try or model cannot help
const isFatal = (err: unknown) => [400, 401, 403].includes((err as { status?: number })?.status ?? 0)

/**
 * Sends a prompt to Gemini and returns the text reply.
 * deadline: time (ms since epoch) to give up by; must be inside the route's maxDuration.
 * tryMs: longest wait for a single request before moving on to the next model.
 */
export async function generateText(prompt: string, { apiKey, deadline, tryMs, json = false }: {
  apiKey: string
  deadline: number
  tryMs: number
  json?: boolean
}): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey)
  let lastError: unknown = new Error('Gemini: out of time')
  for (const [i, name] of TRIES.entries()) {
    if (i === MODELS.length) await new Promise(r => setTimeout(r, 1500)) // second round: let a short spike pass
    const left = deadline - Date.now()
    if (left < MIN_TRY_MS) break
    try {
      const model = genAI.getGenerativeModel({
        model: name,
        ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
      })
      const result = await model.generateContent(prompt, { timeout: Math.min(tryMs, left) })
      return result.response.text()
    } catch (err) {
      lastError = err
      if (isFatal(err)) break
      console.warn(`Gemini ${name} failed, trying next:`, err instanceof Error ? err.message.slice(0, 300) : err)
    }
  }
  throw lastError
}
