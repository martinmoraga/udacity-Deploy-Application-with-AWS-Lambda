import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb'

const dynamoDb = DynamoDBDocumentClient.from(new DynamoDBClient({}))

export async function handler(event) {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const todoId = event.pathParameters?.todoId
  if (!todoId) {
    return response(400, { message: 'TODO id is required' })
  }

  let updatedTodo
  try {
    updatedTodo = JSON.parse(event.body)
  } catch {
    return response(400, { message: 'Request body must be valid JSON' })
  }

  const fields = ['name', 'dueDate', 'done']
  const updates = fields.filter((field) => updatedTodo[field] !== undefined)
  if (updates.length === 0) {
    return response(400, { message: 'At least one TODO field must be provided' })
  }

  const expressionNames = {}
  const expressionValues = {}
  const setExpressions = updates.map((field, index) => {
    const valueKey = `:value${index}`
    expressionValues[valueKey] = updatedTodo[field]
    if (field === 'dueDate') {
      expressionNames[`#field${index}`] = 'dueDate'
      expressionNames[`#index${index}`] = 'indexKey'
      return `#field${index} = ${valueKey}, #index${index} = ${valueKey}`
    }
    expressionNames[`#field${index}`] = field
    return `#field${index} = ${valueKey}`
  })

  try {
    const result = await dynamoDb.send(
      new UpdateCommand({
        TableName: process.env.TODOS_TABLE,
        Key: { partitionKey: userId, sortKey: todoId },
        UpdateExpression: `SET ${setExpressions.join(', ')}`,
        ExpressionAttributeNames: expressionNames,
        ExpressionAttributeValues: expressionValues,
        ConditionExpression: 'attribute_exists(partitionKey)',
        ReturnValues: 'ALL_NEW'
      })
    )
    return response(200, { item: result.Attributes })
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') {
      return response(404, { message: 'TODO was not found' })
    }
    throw error
  }
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(body)
  }
}
