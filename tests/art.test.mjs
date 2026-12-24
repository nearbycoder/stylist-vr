import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { clients, studios, tools } from '../content/catalog.js'
import { portrait, cape, fiberMesh } from '../src/art/client.js'
import { installStudio } from '../src/art/studio.js'
import { stationKit, equip, decorate, accessories } from '../src/art/tools.js'
import { toolDefault } from '../content/techniques.js'

function validate(name, { vertices, indices, radius }) {
  const count = vertices.length / 8
  assert.ok(count > 0 && Number.isInteger(count), name + ' has complete vertices')
  assert.ok(Number.isFinite(radius) && radius > 0, name + ' has finite bounds')
  assert.ok(vertices.every(Number.isFinite), name + ' has a non-finite vertex or morph')
  assert.ok(indices.length > 0 && indices.length % 3 === 0, name + ' triangulation')
  assert.ok(
    indices.every((i) => i < count),
    name + ' index out of bounds',
  )
}
test('every client has finite motion channels, facial hair anchors and complete triangles', async () => {
  const header = JSON.parse(await readFile('public/models/faces.json'))
  const b = await readFile('public/models/faces.bin')
  const data = new Int16Array(b.buffer, b.byteOffset, b.length / 2)
  assert.equal(
    data.length,
    header.quads * 4 +
      header.vertices * 3 * (header.faces.length + header.shapes.length + header.pigments.length),
  )
  const chartFile = await readFile('public/models/complexion.bin')
  assert.equal(chartFile.byteLength, header.vertices * 4)
  const chart = new Uint16Array(chartFile.buffer, chartFile.byteOffset, header.vertices * 2)
  for (const client of clients) {
    const [head, eyes, anchors] = portrait(
      [header, data, chart],
      { ...client, seed: client.id },
      client.id % 2,
    )
    validate(client.name, head)
    validate(client.name, eyes)
    assert.equal(head.detail.length, head.vertices.length / 2)
    let covered = 0
    for (let k = 0; k < head.detail.length; k += 4) {
      if (!head.detail[k + 2]) continue
      const slot = Math.floor((4 * head.detail[k]) / 65535) + 4 * Math.floor((2 * head.detail[k + 1]) / 65535)
      assert.equal(slot, client.skin, 'complexion tile for ' + client.name)
      assert.ok(head.detail[k + 3] > 0)
      if (head.detail[k + 2] > 62000) covered++
    }
    assert.ok(covered > 800, client.name + ' has an incomplete face chart')
    assert.equal(anchors.length, 136 * 3)
    // The top of the philtrum, its midpoint and the upper lip are fixed
    // landmarks of the source mesh and survive one subdivision pass.
    const coord = (id, axis) => head.vertices[8 * id + axis]
    if (client.beard) {
      for (let k = 120; k < 136; k++) {
        const [x, y, z] = anchors.subarray(k * 3, k * 3 + 3)
        const center = Math.abs(x) < 0.006
        assert.ok(y < coord(373, 1), client.name + ' has a moustache above the base of the nose')
        assert.ok(y > coord(398, 1) - 0.001, client.name + ' has a moustache below the lip')
        if (center) assert.ok(Math.abs(z - coord(386, 2)) < 0.004, client.name + ' has a floating moustache')
      }
    }
    assert.ok(anchors.every((x) => Number.isFinite(x) && Math.abs(x) < 0.16))
  }
})
test('all procedural equipment, studio themes and guide meshes are valid at build time', () => {
  const probe = {
    controls: new Float32Array(64),
    mesh(slot, model) {
      validate(this.asset + ' slot ' + slot, model)
    },
  }
  for (const tool of tools) {
    probe.asset = tool.name
    equip(probe, toolDefault(tool.id))
  }
  for (const [id, label] of accessories.entries()) {
    probe.asset = label
    decorate(probe, id)
  }
  probe.asset = 'Equipment'
  stationKit(probe)
  for (const [id, [label]] of studios.entries()) {
    probe.asset = label
    installStudio(probe, { theme: id, floor: id, light: id, chair: id, stations: 4 })
  }
  validate('Cape', cape())
  for (const quality of [0, 1, 2]) validate('Guides ' + quality, fiberMesh(quality))
})

test('the mirror keeps the full set of hair guides without redrawing every ribbon or an unused beard', () => {
  const maxIndex = (mesh) => {
    let max = 0
    for (let j = 0; j < mesh.vertices.length; j += 8) max = Math.max(max, mesh.vertices[j])
    return max
  }
  const front = fiberMesh(1, false)
  const mirror = fiberMesh(0, false)
  const beard = fiberMesh(1, true)
  assert.equal(maxIndex(front), 383)
  assert.equal(maxIndex(mirror), 383)
  assert.equal(maxIndex(beard), 519)
  assert.ok(mirror.indices.length < front.indices.length / 4)
  assert.ok(front.indices.length < beard.indices.length)
})

test('every working tool fits a unique reachable slot on an XR drawer', async () => {
  const { drawers, drawerModel, rackKit } = await import('../src/art/rack.js')
  const models = new Map()
  const probe = { mesh: (slot, model) => models.set(slot, model), controls: new Float32Array(64) }
  rackKit(probe)
  for (const [slot, model] of models) validate('rack ' + slot, model)
  assert.ok(models.has(32) && models.has(39) && models.has(40))
  assert.deepEqual(
    drawers.flat().sort((a, b) => a - b),
    tools.map((t) => t.id),
  )
  for (const row of drawers) {
    assert.equal(row.length, 6)
    for (const id of row) {
      const settings = toolDefault(id)
      const m = drawerModel(settings)
      validate(tools[id].name, m)
      for (let j = 0; j < m.vertices.length; j += 8) {
        assert.ok(Math.abs(m.vertices[j]) <= 0.0741 && Math.abs(m.vertices[j + 1]) <= 0.0351)
        assert.ok(m.vertices[j + 2] >= 0.001 && m.vertices[j + 2] <= 0.064)
      }
    }
  }
})
