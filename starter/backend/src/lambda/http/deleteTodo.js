import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, DeleteCommand } from '@aws-sdk/lib-dynamodb'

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

  try {
    const result = await dynamoDb.send(
      new DeleteCommand({
        TableName: process.env.TODOS_TABLE,
        Key: { partitionKey: userId, sortKey: todoId },
        ConditionExpression: 'attribute_exists(partitionKey)',
        ReturnValues: 'ALL_OLD'
      })
    )
    return result.Attributes
      ? response(204)
      : response(404, { message: 'TODO was not found' })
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
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  }
}
