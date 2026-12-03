import { randomUUID } from 'node:crypto'
import { createLogger } from '../utils/logger.mjs'
import { AppError } from '../errors.mjs'
import {
  deleteTodo as deleteTodoRecord,
  putTodo,
  queryTodosByUser,
  setTodoAttachmentKey,
  updateTodo as updateTodoRecord
} from '../dataLayer/dynamoDb.mjs'
import {
  createAttachmentKey,
  createDownloadUrl,
  createUploadUrl
} from '../dataLayer/s3.mjs'

const logger = createLogger('todos')

export async function listTodosForUser(userId) {
  return runLogged('list todos', {}, async () => {
    const todos = await queryTodosByUser(userId)
    return Promise.all(
      todos.map(async (todo) => {
        if (!todo.attachmentKey) return todo
        return {
          ...todo,
          attachmentUrl: await createDownloadUrl(todo.attachmentKey)
        }
      })
    )
  })
}

export async function createTodoForUser(userId, input) {
  return runLogged('create todo', {}, async () => {
    if (!isObject(input) || !isNonEmptyString(input.name) || !isNonEmptyString(input.dueDate)) {
      throw new AppError(400, 'Both name and dueDate are required')
    }

    const todoId = randomUUID()
    const item = {
      userId,
      todoId,
      name: input.name.trim(),
      dueDate: input.dueDate,
      partitionKey: userId,
      sortKey: todoId,
      indexKey: input.dueDate
    }

    await putTodo(item)
    return item
  })
}

export async function updateTodoForUser(userId, todoId, input) {
  return runLogged('update todo', { todoId }, async () => {
    if (!isObject(input)) {
      throw new AppError(400, 'Request body must be a JSON object')
    }

    const updates = {}
    if (input.name !== undefined) {
      if (!isNonEmptyString(input.name)) {
        throw new AppError(400, 'name must be a non-empty string')
      }
      updates.name = input.name.trim()
    }
    if (input.dueDate !== undefined) {
      if (!isNonEmptyString(input.dueDate)) {
        throw new AppError(400, 'dueDate must be a non-empty string')
      }
      updates.dueDate = input.dueDate
      updates.indexKey = input.dueDate
    }
    if (input.done !== undefined) {
      if (typeof input.done !== 'boolean') {
        throw new AppError(400, 'done must be a boolean')
      }
      updates.done = input.done
    }
    if (Object.keys(updates).length === 0) {
      throw new AppError(400, 'At least one TODO field must be provided')
    }

    const item = await updateTodoRecord(userId, todoId, updates)
    if (!item) throw new AppError(404, 'TODO was not found')
    return item
  })
}

export async function deleteTodoForUser(userId, todoId) {
  return runLogged('delete todo', { todoId }, async () => {
    const deleted = await deleteTodoRecord(userId, todoId)
    if (!deleted) throw new AppError(404, 'TODO was not found')
  })
}

export async function createTodoAttachmentUpload(userId, todoId) {
  return runLogged('prepare attachment upload', { todoId }, async () => {
    const attachmentKey = createAttachmentKey(userId, todoId)
    const todoExists = await setTodoAttachmentKey(userId, todoId, attachmentKey)
    if (!todoExists) throw new AppError(404, 'TODO was not found')
    return createUploadUrl(attachmentKey)
  })
}

async function runLogged(operation, context, callback) {
  try {
    const result = await callback()
    logger.info(`${operation} succeeded`, context)
    return result
  } catch (error) {
    logger.error(`${operation} failed`, {
      ...context,
      error: error.message,
      errorName: error.name
    })
    throw error
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}
