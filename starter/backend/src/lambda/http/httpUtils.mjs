import { AppError } from '../../errors.mjs'
import { createLogger } from '../../utils/logger.mjs'

const logger = createLogger('http')

export function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Access-Control-Allow-Origin': '*' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  }
}

export function parseJsonBody(event) {
  try {
    return JSON.parse(event.body)
  } catch {
    throw new AppError(400, 'Request body must be valid JSON')
  }
}

export function withHttpErrors(handler) {
  return async (event) => {
    try {
      return await handler(event)
    } catch (error) {
      const statusCode = error.statusCode ?? 500
      logger.error('Request failed', {
        method: event.httpMethod,
        path: event.path,
        statusCode,
        error: error.message,
        errorName: error.name
      })
      return response(
        statusCode,
        statusCode === 500 ? { message: 'Internal server error' } : { message: error.message }
      )
    }
  }
}
