import { NewOrder } from '../../api/sales';
import { actionsFor, PurchaseAttempt, stepsOf } from './order-rules';

describe('acciones por estado', () => {
  it('siguen la tabla de Musa', () => {
    expect(actionsFor('Created')).toEqual(['pay', 'cancel']);
    expect(actionsFor('Paid')).toEqual(['dispatch', 'cancel']);
    expect(actionsFor('Dispatched')).toEqual(['complete']);
  });
  it.each(['Completed', 'Cancelled', 'Failed'] as const)('%s es final', (status) =>
    expect(actionsFor(status)).toEqual([]),
  );
});

describe('avance del pedido', () => {
  it('señala dónde va y lo que falta', () =>
    expect(stepsOf('Paid').map((s) => s.state)).toEqual(['done', 'now', 'pending', 'pending']));
  it.each(['Cancelled', 'Failed'] as const)('%s no avanza', (status) =>
    expect(stepsOf(status)).toEqual([]),
  );
});

describe('PurchaseAttempt', () => {
  const order: NewOrder = {
    customerId: 1,
    branchId: null,
    employeeId: null,
    notes: null,
    delivery: { street: 'a', city: 'b', country: 'c' },
    lines: [{ productId: 40, quantity: 1 }],
  };
  let n = 0;
  const attempt = () => new PurchaseAttempt(() => `k${++n}`);

  it('conserva la clave al reintentar lo mismo', () => {
    const a = attempt();
    expect(a.keyFor(order)).toBe(a.keyFor(structuredClone(order)));
  });
  it('cambia la clave si cambia el pedido', () => {
    const a = attempt();
    const first = a.keyFor(order);
    expect(a.keyFor({ ...order, lines: [{ productId: 40, quantity: 2 }] })).not.toBe(first);
  });
});
