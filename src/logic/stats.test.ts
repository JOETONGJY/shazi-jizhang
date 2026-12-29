import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetProgress, budgetSpendingByCategory, sumByCategory, groupByDay, monthlyTrend, monthTotals, fmtMoney } from './stats';
import type { TxWithNames } from '../types';

const catMap = new Map([
  [1, { name: '饮食', icon: '🍚' }],
  [2, { name: '交通', icon: '🚕' }],
  [6, { name: '其他', icon: '🧩' }],
]);

function tx(p: Partial<TxWithNames>): TxWithNames {
  return {
    id: p.id ?? 1,
    type: p.type ?? 'expense',
    amount: p.amount ?? 0,
    categoryId: p.categoryId ?? 1,
    accountId: p.accountId ?? 1,
    date: p.date ?? '2026-10-01',
    note: p.note ?? '',
    createdAt: '',
    updatedAt: '',
    categoryName: catMap.get(p.categoryId ?? 1)?.name ?? '未知分类',
    categoryIcon: catMap.get(p.categoryId ?? 1)?.icon ?? '📦',
    accountName: '微信',
  };
}

test('sumByCategory 汇总并降序', () => {
  const out = sumByCategory(
    [
      tx({ categoryId: 1, amount: 32 }),
      tx({ categoryId: 1, amount: 18 }),
      tx({ categoryId: 2, amount: 100 }),
    ],
    catMap,
    'expense',
  );
  assert.equal(out.length, 2);
  assert.equal(out[0].name, '交通');
  assert.equal(out[0].total, 100);
  assert.equal(out[1].total, 50);
  assert.equal(out[1].pct, 33);
});

test('sumByCategory 过滤收入', () => {
  const out = sumByCategory([tx({ type: 'income', categoryId: 1, amount: 500 })], catMap, 'expense');
  assert.equal(out.length, 0);
});

test('monthTotals', () => {
  const t = monthTotals([tx({ amount: 10 }), tx({ type: 'income', amount: 100 }), tx({ amount: 5.5 })]);
  assert.deepEqual(t, { expense: 15.5, income: 100 });
});

test('大类预算合计各分项、直接支出，排除收入与其他分类', () => {
  const categories = [
    { id: 6, parentId: null },
    { id: 7, parentId: 6 },
    { id: 8, parentId: 6 },
    { id: 1, parentId: null },
  ];
  const bills = [
    tx({ categoryId: 7, amount: 60, accountId: 1 }),
    tx({ categoryId: 8, amount: 70, accountId: 2 }),
    tx({ categoryId: 1, amount: 5 }),
    tx({ categoryId: 7, amount: 20, type: 'income' }),
  ];
  const totals = budgetSpendingByCategory(bills, categories);
  assert.deepEqual([...totals], [[6, 130], [1, 5]]);
  bills.push(tx({ categoryId: 6, amount: 0.31 }));
  assert.equal(budgetSpendingByCategory(bills, categories).get(6), 130.31);
});

test('超支按实际比例展示，圆环最多一圈，剩余不为负', () => {
  assert.deepEqual(budgetProgress(100, 130), {
    spent: 130, remaining: 0, over: true, progress: 1, percent: 130,
  });
  assert.equal(budgetProgress(100, 100).over, false);
  assert.equal(budgetProgress(100, 99.99).remaining, 0.01);
  assert.equal(budgetProgress(0, 100).progress, 0);
});

test('groupByDay 日期倒序分组', () => {
  const groups = groupByDay([
    tx({ id: 3, date: '2026-10-01', amount: 68 }),
    tx({ id: 1, date: '2026-10-01', amount: 32 }),
    tx({ id: 2, date: '2026-09-30', amount: 18 }),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].date, '2026-10-01');
  assert.equal(groups[0].expense, 100);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].date, '2026-09-30');
});

test('monthlyTrend 空月补零', () => {
  const out = monthlyTrend(
    [tx({ date: '2026-08-02', amount: 100 }), tx({ type: 'income', date: '2026-08-15', amount: 900 })],
    ['2026-07', '2026-08', '2026-09'],
  );
  assert.deepEqual(out, [
    { month: '2026-07', expense: 0, income: 0 },
    { month: '2026-08', expense: 100, income: 900 },
    { month: '2026-09', expense: 0, income: 0 },
  ]);
});

test('fmtMoney 千分位两位小数', () => {
  assert.equal(fmtMoney(4568), '4,568.00');
  assert.equal(fmtMoney(0.5), '0.50');
});
