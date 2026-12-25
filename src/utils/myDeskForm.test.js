import { describe, expect, it } from 'vitest'
import { applyMyDeskForm, isMyDeskDndSentinel, myDeskSaveBody } from './myDeskForm.js'

const desk = { shortuid: 'k16798', pkey: '101' }

describe('isMyDeskDndSentinel', () => {
  it('matches shortuid or pkey and ignores blanks', () => {
    expect(isMyDeskDndSentinel('k16798', desk)).toBe(true)
    expect(isMyDeskDndSentinel('101', desk)).toBe(true)
    expect(isMyDeskDndSentinel(' 101 ', desk)).toBe(true)
    expect(isMyDeskDndSentinel('', desk)).toBe(false)
    expect(isMyDeskDndSentinel('102', desk)).toBe(false)
    expect(isMyDeskDndSentinel('101', null)).toBe(false)
  })
})

describe('applyMyDeskForm', () => {
  it('copies settings and stringifies ringdelay', () => {
    expect(
      applyMyDeskForm({
        desk,
        dnd: false,
        cfim: '200',
        cfbs: '201',
        ringdelay: 20,
        cellphone: '07700900123',
        celltwin: 'ON',
        vmailfwd: 'desk@example.com'
      })
    ).toEqual({
      cfim: '200',
      cfbs: '201',
      ringdelay: '20',
      dnd: false,
      cellphone: '07700900123',
      celltwin: 'ON',
      vmailfwd: 'desk@example.com'
    })
  })

  it('clears Forward immediate when DND is on or cfim is the desk sentinel', () => {
    expect(applyMyDeskForm({ desk, dnd: true, cfim: '200' }).cfim).toBe('')
    expect(applyMyDeskForm({ desk, dnd: false, cfim: 'k16798' }).cfim).toBe('')
    expect(applyMyDeskForm({ desk, dnd: false, cfim: '101' }).cfim).toBe('')
  })

  it('forces Cell twin OFF when Cell phone is empty', () => {
    expect(applyMyDeskForm({ desk, cellphone: '', celltwin: 'ON' }).celltwin).toBe('OFF')
    expect(applyMyDeskForm({ desk, cellphone: '  ', celltwin: 'ON' }).celltwin).toBe('OFF')
    expect(applyMyDeskForm({ desk, cellphone: null, celltwin: 'ON' }).celltwin).toBe('OFF')
  })

  it('defaults missing fields', () => {
    expect(applyMyDeskForm(null)).toEqual({
      cfim: '',
      cfbs: '',
      ringdelay: '',
      dnd: false,
      cellphone: '',
      celltwin: 'OFF',
      vmailfwd: ''
    })
    expect(applyMyDeskForm({ desk, ringdelay: 0 }).ringdelay).toBe('0')
  })
})

describe('myDeskSaveBody', () => {
  const form = {
    dnd: false,
    cfim: ' 200 ',
    cfbs: ' 201 ',
    ringdelay: '15',
    cellphone: ' 07700900123 ',
    celltwin: 'ON',
    vmailfwd: ' desk@example.com '
  }

  it('trims fields and parses ringdelay', () => {
    expect(myDeskSaveBody(form, desk)).toEqual({
      dnd: false,
      cfim: '200',
      cfbs: '201',
      ringdelay: 15,
      cellphone: '07700900123',
      celltwin: 'ON',
      vmailfwd: 'desk@example.com'
    })
  })

  it('sends nulls for empty optional fields', () => {
    expect(
      myDeskSaveBody(
        {
          dnd: false,
          cfim: '  ',
          cfbs: '',
          ringdelay: '',
          cellphone: '  ',
          celltwin: 'ON',
          vmailfwd: ''
        },
        desk
      )
    ).toEqual({
      dnd: false,
      cfim: null,
      cfbs: null,
      ringdelay: null,
      cellphone: null,
      celltwin: 'OFF',
      vmailfwd: null
    })
  })

  it('omits cfim while DND is on so the API can write the sentinel', () => {
    const body = myDeskSaveBody({ ...form, dnd: true, cfim: '200' }, desk)
    expect(body.dnd).toBe(true)
    expect(body).not.toHaveProperty('cfim')
  })

  it('clears cfim when it is the desk sentinel', () => {
    expect(myDeskSaveBody({ ...form, cfim: 'k16798' }, desk).cfim).toBeNull()
    expect(myDeskSaveBody({ ...form, cfim: '101' }, desk).cfim).toBeNull()
  })

  it('forces Cell twin OFF when Cell phone is empty', () => {
    expect(myDeskSaveBody({ ...form, cellphone: '', celltwin: 'ON' }, desk).celltwin).toBe('OFF')
  })
})
