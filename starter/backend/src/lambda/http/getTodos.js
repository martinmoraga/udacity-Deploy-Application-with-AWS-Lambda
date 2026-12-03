import { listTodosForUser } from '../../businessLogic/todos.mjs'
import { response, withHttpErrors } from './httpUtils.mjs'

export const handler = withHttpErrors(async (event) => {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const items = await listTodosForUser(userId)
  return response(200, { items })
})
