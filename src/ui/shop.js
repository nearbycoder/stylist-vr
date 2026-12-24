import { tools, services, locations, staffNames, clients, recipes } from '../../content/catalog.js'
import { decorPicks } from '../../content/interiors.js'
import { levels, investments, priceText, shopLabel, furniture, awards } from '../../content/management.js'
import { btn, compact, row, tabs, title, text, bar, disabled, swatch } from './dom.js'
import { icon, esc, money } from './icons.js'
const stat = (name, value) => '<div><strong>' + value + '</strong><span>' + name + '</span></div>'
const badge = (label, value) => '<div class="metrics"><span>' + label + '</span><b>' + value + '</b></div>'
function shop(g, tab) {
  const s = g.studio,
    a = s.account,
    e = g.e
  const tabsHtml = tabs(
    'Manage salon',
    ['Business', 'Products', 'Interior', 'Records'],
    tab,
    (i) => 'shopTab ' + i,
  )
  const wallet =
    '<div class="shop-numbers">' +
    stat('Balance', money(a.cash)) +
    stat('Reputation', a.rep + '%') +
    stat('Training', a.xp + ' XP') +
    '</div>'
  const name =
    '<div class="shop-title">' +
    icon('store', 20) +
    '<b>' +
    esc(s.data.brand) +
    '</b> · ' +
    locations[a.active] +
    compact('rename', 'Rename salon', 'tint', 'small') +
    '</div>'
  const layout = (body) => name + wallet + tabsHtml + body
  if (tab === 0) {
    const list = investments(a).map((item) => {
      const k = item.kind,
        price = e.price(k)
      const label = price === -1 && (k !== 4 || a.staff) ? 'Complete' : priceText(price, item.requirement)
      return row('buy ' + k + ' 0', item.label, item.info, item.icon, label, false, disabled(price < 0))
    })
    const branches = locations
      .slice(0, a.branches)
      .map((place, i) => row('buy 11 ' + i, place, 'Studio ' + (i + 1), 'store', '', a.active === i))
      .join('')
    return layout(
      title(levels[a.tier] + ' · ' + a.regulars + ' regulars') +
        list[0] +
        text(
          a.exclusive
            ? 'Exclusive clients are now booking with you.'
            : 'Reach 9 visits and 80% reputation for exclusive bookings.',
        ) +
        title('Team & growth') +
        list.slice(1).join('') +
        title('Locations') +
        branches,
    )
  }
  if (tab === 1) {
    const messages = [
      'A full mixing bowl for all shades.',
      'Repair uneven or heat-damaged hair.',
      'Separate colors for a clean contrast.',
      'Restore lost length or add volume.',
    ]
    return layout(
      text('One unit covers every application during an appointment. Supplies are shared by all locations.') +
        title('Stock') +
        services
          .map((label, i) =>
            row(
              'buy 0 ' + i,
              label + ' × ' + a.stock[i],
              messages[i],
              ['tint', 'mask', 'foil', 'extend'][i],
              priceText(e.price(0, i)),
              false,
              disabled(e.price(0, i) < 0),
            ),
          )
          .join('') +
        title('Your range') +
        row(
          'line',
          esc(s.data.line),
          a.products +
            ' products · ' +
            money(a.products * (7 + Math.floor(a.regulars / 4))) +
            ' in sales per visit.',
          'shampoo',
          'Rename',
        ),
    )
  }
  if (tab === 2) return layout(interior(g))
  const ledger = s.data.history
    .slice(0, 16)
    .map((x) =>
      badge(
        x.cost
          ? esc(shopLabel(a, x.kind, x.id))
          : esc(clients[x.client].name + ' · ' + recipes[x.recipe].name),
        x.cost ? '−' + money(x.cost) : '+' + money(x.total),
      ),
    )
    .join('')
  const roster = Object.entries(s.data.clients)
    .map(([id, c]) =>
      badge(
        esc(clients[+id].name) + (s.regular(+id) ? ' · Regular' : ''),
        c.visits + (c.visits === 1 ? ' visit · ' : ' visits · ') + c.best + '% best',
      ),
    )
    .join('')
  return layout(
    title('Cash flow') +
      badge('Income', money(a.sales)) +
      badge('Tips included', money(a.tips)) +
      badge('Expenses', money(a.expenses)) +
      badge('Net', money(a.sales - a.expenses)) +
      title('Milestones') +
      awards
        .map(
          ([label, goal, met]) =>
            '<div class="record">' +
            icon(met(a) ? 'check' : 'lock', 16) +
            '<span>' +
            esc(label) +
            '</span><small>' +
            esc(goal) +
            '</small></div>',
        )
        .join('') +
      title('Client book · ' + a.completed + ' visits') +
      (roster || text('Finish your first booking to begin a client history.')) +
      title('Latest transactions') +
      (ledger || text('No transactions yet.')),
  )
}

export function interior(g) {
  const d = g.studio.design
  let body = text(
    g.career
      ? 'Your purchases stay in the collection. Each location remembers its own design.'
      : 'Try any combination. Your career salon stays as you left it.',
  )
  for (const [i, list] of decorPicks.entries()) {
    const selection = [d.theme, d.chair, d.floor, d.light][i]
    const picks = list
      .map(([name, value], id) => {
        const price = g.career ? g.e.price(7 + i, id) : 0
        const c = i === 3 ? [0xecc187, 0xffecd6, 0xcb7751, 0xffffff][id] : value || 0x733547
        const chosen = id === selection
        return btn(
          'buy ' + (i + 7) + ' ' + id,
          swatch(c) +
            '<div>' +
            esc(name) +
            '<small>' +
            (chosen ? 'In use' : price > 0 ? money(price) : 'Select') +
            '</small></div>' +
            (chosen ? icon('check', 17) : ''),
          '',
          'tile' + (chosen ? ' on' : ''),
        )
      })
      .join('')
    body += title(furniture[i]) + '<div class="decor-grid">' + picks + '</div>'
  }
  return body + btn('close', 'Back to styling', 'check', 'btn gold wide')
}
export function management(app) {
  const g = app.game
  return g.career ? shop(g, app.shopTab) : interior(g)
}
export function nameForm(app, key) {
  const field = key === 'rename' ? 'brand' : 'line'
  return (
    '<form id="name-form" data-field="' +
    field +
    '"><label>Display name<input type="text" name="name" value="' +
    esc(app.game.studio.data[field]) +
    '" maxlength="28" required></label><button class="btn gold wide">Save name</button></form>'
  )
}
