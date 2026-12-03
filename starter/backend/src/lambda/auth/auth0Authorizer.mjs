import Axios from 'axios'
import jsonwebtoken from 'jsonwebtoken'
import { createPublicKey } from 'node:crypto'
import { createLogger } from '../../utils/logger.mjs'

const logger = createLogger('auth')

export async function handler(event) {
  try {
    const jwtToken = await verifyToken(event.authorizationToken)

    return {
      principalId: jwtToken.sub,
      policyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Action: 'execute-api:Invoke',
            Effect: 'Allow',
            Resource: '*'
          }
        ]
      }
    }
  } catch (e) {
    logger.error('User not authorized', { error: e.message })

    return {
      principalId: 'user',
      policyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Action: 'execute-api:Invoke',
            Effect: 'Deny',
            Resource: '*'
          }
        ]
      }
    }
  }
}

async function verifyToken(authHeader) {
  const token = getToken(authHeader)
  const decodedJwt = jsonwebtoken.decode(token, { complete: true })
  const domain = process.env.AUTH0_DOMAIN

  if (!domain) throw new Error('AUTH0_DOMAIN is not configured')
  if (!decodedJwt || !decodedJwt.header || !decodedJwt.header.kid)
    throw new Error('Invalid JWT')
  if (decodedJwt.header.alg !== 'RS256')
    throw new Error('Unsupported JWT signing algorithm')

  const issuer = `https://${domain}/`
  const jwksUrl = `${issuer}.well-known/jwks.json`
  const { data } = await Axios.get(jwksUrl)
  const signingKey = data.keys.find(
    (key) => key.kid === decodedJwt.header.kid && key.kty === 'RSA'
  )

  if (!signingKey) throw new Error('Signing key not found')

  const publicKey = createPublicKey({ key: signingKey, format: 'jwk' })
  const verifiedJwt = jsonwebtoken.verify(token, publicKey, {
    algorithms: ['RS256'],
    issuer,
    audience: `https://${domain}/api/v2/`
  })

  if (!verifiedJwt.sub) throw new Error('JWT has no subject')

  return verifiedJwt
}

function getToken(authHeader) {
  if (!authHeader) throw new Error('No authentication header')

  if (!authHeader.toLowerCase().startsWith('bearer '))
    throw new Error('Invalid authentication header')

  const split = authHeader.split(' ')
  const token = split[1]

  return token
}
