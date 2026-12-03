import { createTodoForUser } from '../../businessLogic/todos.mjs'
import { parseJsonBody, response, withHttpErrors } from './httpUtils.mjs'

export const handler = withHttpErrors(async (event) => {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const item = await createTodoForUser(userId, parseJsonBody(event))
  return response(201, { item })
})

