import { buildWhere } from './car-where.translator'

describe('buildWhere', () => {
  it('empty where → TRUE, no params', () => {
    expect(buildWhere({})).toEqual({ sql: 'TRUE', params: [] })
  })

  it('equals on a mapped field', () => {
    expect(buildWhere({ brand: { equals: 'bmw' } })).toEqual({
      sql: 'brand = $1',
      params: ['bmw'],
    })
  })

  it('carId maps to car_id column', () => {
    expect(buildWhere({ carId: { equals: 'mock-1' } }).sql).toBe('car_id = $1')
  })

  it('like → ILIKE substring', () => {
    const f = buildWhere({ color: { like: 'czerw' } })
    expect(f.sql).toBe("color ILIKE '%' || $1 || '%'")
    expect(f.params).toEqual(['czerw'])
  })

  it('in / not_in → ANY / ALL', () => {
    expect(buildWhere({ year: { in: [2018, 2019] } })).toEqual({
      sql: 'year = ANY($1)',
      params: [[2018, 2019]],
    })
    expect(buildWhere({ year: { not_in: [2000] } })).toEqual({
      sql: 'year <> ALL($1)',
      params: [[2000]],
    })
  })

  it('exists adds no param and does not consume a placeholder', () => {
    expect(buildWhere({ description: { exists: true } })).toEqual({
      sql: 'description IS NOT NULL',
      params: [],
    })
    // exists не должен сдвигать нумерацию следующего параметра
    const f = buildWhere({ description: { exists: false }, brand: { equals: 'audi' } })
    expect(f.sql).toBe('description IS NULL AND brand = $1')
    expect(f.params).toEqual(['audi'])
  })

  it('multiple operators on one field are ANDed', () => {
    const f = buildWhere({ price_zl: { greater_than: 1000, less_than: 5000 } })
    expect(f.sql).toBe('price_zl > $1 AND price_zl < $2')
    expect(f.params).toEqual([1000, 5000])
  })

  it('unknown field is ignored (whitelist)', () => {
    expect(buildWhere({ hacker: { equals: 'x' } } as never)).toEqual({ sql: 'TRUE', params: [] })
  })

  it('nested and/or keep $n contiguous and params aligned', () => {
    const f = buildWhere({
      or: [{ brand: { like: 'bmw' } }, { brand: { like: 'audi' } }],
      and: [{ year: { greater_than: 2015 } }],
    })
    // params в порядке появления плейсхолдеров: and обрабатывается раньше or
    expect(f.params).toEqual([2015, 'bmw', 'audi'])
    expect(f.sql).toContain('$1')
    expect(f.sql).toContain('$2')
    expect(f.sql).toContain('$3')
    expect(f.sql).not.toContain('$4')
    // $2 и $3 — это две ветки or
    expect(f.sql).toContain("brand ILIKE '%' || $2 || '%'")
    expect(f.sql).toContain("brand ILIKE '%' || $3 || '%'")
  })
})
