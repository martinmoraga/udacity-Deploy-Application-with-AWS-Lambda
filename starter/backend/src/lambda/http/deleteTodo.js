import { deleteTodoForUser } from '../../businessLogic/todos.mjs'
import { response, withHttpErrors } from './httpUtils.mjs'

export const handler = withHttpErrors(async (event) => {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const todoId = event.pathParameters?.todoId
  if (!todoId) return response(400, { message: 'TODO id is required' })

  await deleteTodoForUser(userId, todoId)
  return response(204)
})
