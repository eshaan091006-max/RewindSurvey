import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { niceTicks, PriceChart } from './PriceChart'

const flat = (n: number, v: number) => Array.from({ length: n }, () => v)
const prices = [99, 1000, 2000, 3000, 4000, 5000, 6000]
const curves = { prices, tooCheap: flat(7, 0), cheap: flat(7, 0), expensive: flat(7, 0), tooExpensive: flat(7, 0) }

it('labels the price axis with round amounts', () => {
  expect(niceTicks(99, 6000)).toEqual([1000, 2000, 3000, 4000, 5000, 6000])
  expect(niceTicks(0, 900)).toEqual([0, 200, 400, 600, 800])
})

it('keeps the optimal and indifference labels apart when the two prices are close', () => {
  const { container } = render(
    <PriceChart curves={curves} points={{ n: 4, opp: 1100, ipp: 1200, pmc: 900, pme: 2100, enough: false }} />,
  )
  const labels = [...container.querySelectorAll('text.marker')]
  expect(labels.map(l => l.textContent)).toEqual(['Optimal ₹1,100', 'Indifference ₹1,200'])
  expect(labels[0].getAttribute('y')).not.toBe(labels[1].getAttribute('y'))
})

it('turns a marker label to the left when it would run off the right edge', () => {
  const { container } = render(
    <PriceChart curves={curves} points={{ n: 4, opp: 5900, ipp: null, pmc: null, pme: null, enough: false }} />,
  )
  expect(container.querySelector('text.marker')?.getAttribute('text-anchor')).toBe('end')
})
