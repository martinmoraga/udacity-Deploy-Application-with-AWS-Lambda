import { randomUUID } from 'node:crypto'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb'

const dynamoDb = DynamoDBDocumentClient.from(new DynamoDBClient({}))

export async function handler(event) {
  let newTodo

  try {
    newTodo = JSON.parse(event.body)
  } catch {
    return response(400, { message: 'Request body must be valid JSON' })
  }

  if (!newTodo.name || !newTodo.dueDate) {
    return response(400, { message: 'Both name and dueDate are required' })
  }

  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const todoId = randomUUID()
  const item = {
    userId,
    todoId,
    name: newTodo.name,
    dueDate: newTodo.dueDate,
    partitionKey: userId,
    sortKey: todoId,
    indexKey: newTodo.dueDate
  }

  await dynamoDb.send(
    new PutCommand({
      TableName: process.env.TODOS_TABLE,
      Item: item
    })
  )

  return response(201, { item })
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(body)
  }
}

