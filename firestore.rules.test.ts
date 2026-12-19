/**
 * Security TDD contract verifying the "Dirty Dozen" adversarial payloads
 * against firestore.rules invariants for Yadgar Ice Dish Gola.
 * Run in a Firestore emulator environment with @firebase/rules-unit-testing.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: 'anon' | 'customerA' | 'customerB' | 'unverifiedOwner' | 'admin';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated order creation',
    operation: 'create',
    path: '/orders/ord_unauth_1',
    actor: 'anon',
    payload: { customerUid: 'anon', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Spoofed phone number on order',
    operation: 'create',
    path: '/orders/ord_spoof_phone',
    actor: 'customerA',
    payload: { customerUid: 'uid_a', customerPhone: '+919999999999', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Spoofed customerUid on order',
    operation: 'create',
    path: '/orders/ord_spoof_uid',
    actor: 'customerA',
    payload: { customerUid: 'uid_b', customerPhone: '+919876543210', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Order created directly as completed',
    operation: 'create',
    path: '/orders/ord_skip_status',
    actor: 'customerA',
    payload: { customerUid: 'uid_a', customerPhone: '+919876543210', status: 'completed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isPaid)',
    operation: 'create',
    path: '/orders/ord_shadow_field',
    actor: 'customerA',
    payload: { customerUid: 'uid_a', customerPhone: '+919876543210', status: 'pending', isPaid: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/orders/ord_bad_time',
    actor: 'customerA',
    payload: { customerUid: 'uid_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/orders/invalid$$id',
    actor: 'customerA',
    payload: { customerUid: 'uid_a', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Cross-user PII profile read',
    operation: 'get',
    path: '/users/uid_b',
    actor: 'customerA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Self-assigned admin privilege escalation',
    operation: 'create',
    path: '/admins/uid_a',
    actor: 'customerA',
    payload: { uid: 'uid_a', label: 'Fake Admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Customer modifying menu price',
    operation: 'update',
    path: '/menuItems/stick_gola',
    actor: 'customerA',
    payload: { price: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Customer reopening cancelled order',
    operation: 'update',
    path: '/orders/ord_cancelled',
    actor: 'customerA',
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified owner email spoofing',
    operation: 'list',
    path: '/orders',
    actor: 'unverifiedOwner',
    expected: 'PERMISSION_DENIED',
  },
];
