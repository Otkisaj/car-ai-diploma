import { CATALOG, PHOTO_COLOR_PL, bodyIllustration, chooseCarImage, findModelPhoto, isLocalCarImage } from '@car/shared'
import { makeCar } from './mock-car'

describe('car photos', () => {
  it('matches model and generation (Golf VII → golf-vii photo)', () => {
    const p = findModelPhoto({ brand: 'volkswagen', model: 'golf', generation: 'VII', year: 2015, body_type: 'hatchback' })
    expect(p?.src).toMatch(/^\/car-models\/volkswagen\/golf-vii-/)
  })

  it('aliases catalog names (BMW Seria 3 F30, Mercedes Klasa C W205)', () => {
    expect(findModelPhoto({ brand: 'bmw', model: 'seria 3', generation: 'F30', body_type: 'sedan' })?.src).toContain(
      '/bmw/3-series-f30',
    )
    expect(
      findModelPhoto({ brand: 'mercedes-benz', model: 'klasa c', generation: 'W205', body_type: 'sedan' })?.src,
    ).toContain('/mercedes-benz/c-class-w205')
  })

  it('picks van photos by year when generation is unknown (Sprinter 2010 → W906, 2020 → W907)', () => {
    const at = (year: number) =>
      findModelPhoto({ brand: 'mercedes-benz', model: 'sprinter', year, body_type: 'dostawczy' })?.src
    expect(at(2010)).toContain('sprinter-w906')
    expect(at(2020)).toContain('sprinter-w907')
  })

  it('does not confuse similar model names (Transit ≠ Transit Connect)', () => {
    const p = findModelPhoto({ brand: 'ford', model: 'transit', year: 2016, body_type: 'dostawczy' })
    expect(p?.src).not.toContain('transit-connect')
    expect(p?.src).not.toContain('transit-custom')
  })

  it('never assigns a body type the model does not have', () => {
    for (const [brand, b] of Object.entries(CATALOG)) {
      for (const [model, spec] of Object.entries(b.models)) {
        for (const body of spec.body) {
          const pick = chooseCarImage({ brand, model, year: 2015, body_type: body, color: 'czarny' })
          if (pick.photo) expect(spec.body as readonly string[]).toContain(pick.body_type)
        }
      }
    }
  })

  it('falls back to a body illustration in the listing color', () => {
    expect(bodyIllustration({ body_type: 'kombi', color: 'czerwony' })).toBe('/car-cards-dark/wagon/red.png')
    const pick = chooseCarImage({ brand: 'tesla', model: 'unknown-model', body_type: 'suv', color: 'biały' })
    expect(pick).toMatchObject({ photo: false, image: '/car-cards-dark/suv/white.png', color: 'biały' })
  })

  it('generated listings get a local image and the color of the photo', () => {
    for (let i = 0; i < 500; i++) {
      const c = makeCar({ carId: `img-${i}` })
      expect(isLocalCarImage(c.image)).toBe(true)
      if (c.image.startsWith('/car-models/')) {
        const photoColor = c.image.split('/').pop()!.replace('.jpg', '')
        expect(c.color).toBe(PHOTO_COLOR_PL[photoColor])
        expect(c.description).toContain(`kolor ${c.color}`)
      }
    }
  })
})
