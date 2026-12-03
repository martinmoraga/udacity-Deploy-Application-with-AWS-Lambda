import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand
} from '@aws-sdk/lib-dynamodb'

const dynamoDb = DynamoDBDocumentClient.from(new DynamoDBClient({}))

export async function queryTodosByUser(userId) {
  const items = []
  let lastEvaluatedKey

  do {
    const result = await dynamoDb.send(
      new QueryCommand({
        TableName: process.env.TODOS_TABLE,
        KeyConditionExpression: 'partitionKey = :userId',
        ExpressionAttributeValues: { ':userId': userId },
        ExclusiveStartKey: lastEvaluatedKey
      })
    )
    items.push(...(result.Items ?? []))
    lastEvaluatedKey = result.LastEvaluatedKey
  } while (lastEvaluatedKey)

  return items
}

export async function putTodo(item) {
  await dynamoDb.send(
    new PutCommand({ TableName: process.env.TODOS_TABLE, Item: item })
  )
}

export async function updateTodo(userId, todoId, updates) {
  const expressionNames = {}
  const expressionValues = {}
  const setExpressions = Object.entries(updates).map(([field, value], index) => {
    const nameKey = `#field${index}`
    const valueKey = `:value${index}`
    expressionNames[nameKey] = field
    expressionValues[valueKey] = value
    return `${nameKey} = ${valueKey}`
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
    return result.Attributes ?? null
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') return null
    throw error
  }
}

export async function deleteTodo(userId, todoId) {
  try {
    const result = await dynamoDb.send(
      new DeleteCommand({
        TableName: process.env.TODOS_TABLE,
        Key: { partitionKey: userId, sortKey: todoId },
        ConditionExpression: 'attribute_exists(partitionKey)',
        ReturnValues: 'ALL_OLD'
      })
    )
    return Boolean(result.Attributes)
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') return false
    throw error
  }
}

export async function setTodoAttachmentKey(userId, todoId, attachmentKey) {
  try {
    await dynamoDb.send(
      new UpdateCommand({
        TableName: process.env.TODOS_TABLE,
        Key: { partitionKey: userId, sortKey: todoId },
        UpdateExpression: 'SET attachmentKey = :key',
        ExpressionAttributeValues: { ':key': attachmentKey },
        ConditionExpression: 'attribute_exists(partitionKey)'
      })
    )
    return true
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') return false
    throw error
  }
}
