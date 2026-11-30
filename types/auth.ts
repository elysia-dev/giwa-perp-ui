export interface LoginRequest {
  // EIP-191 personal_sign over the byte-exact login message. The server
  // recovers the signer via `ecrecover`, so no `address` is sent. `timestamp`
  // is client-generated `Date.now()` (ms) and serves as the single-use nonce.
  signature: string
  timestamp: number
}

export interface LoginResponse {
  address: string
  access_expires_in: number
  refresh_expires_in: number
}

export interface RefreshResponse {
  address: string
  access_expires_in: number
  refresh_expires_in: number
}
