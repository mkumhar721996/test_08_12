import { validateCreateDefect } from './validate-defect';
import { PRIORITIES, SEVERITIES } from './defect.types';

describe('validateCreateDefect', () => {
  it.each(['title', 'description', 'componentId'])('rejects empty %s', (f) => {
    const r = validateCreateDefect({ title: 't', description: 'd', componentId: 'c', [f]: '   ' });
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.errors[f as 'title']).toBeDefined();
  });

  it('rejects a missing body', () => {
    const r = validateCreateDefect(undefined);
    expect(r.ok === false && Object.keys(r.errors)).toEqual(['title', 'description', 'componentId']);
  });

  it('accepts no severity and no priority', () => {
    const r = validateCreateDefect({ title: 't', description: 'd', componentId: 'c' });
    expect(r).toEqual({ ok: true, value: expect.objectContaining({ severity: null, priority: null }) });
  });

  it('treats empty strings for severity and priority as not set', () => {
    const r = validateCreateDefect({ title: 't', description: 'd', componentId: 'c', severity: '', priority: '' });
    expect(r).toEqual({ ok: true, value: expect.objectContaining({ severity: null, priority: null }) });
  });

  it('keeps severity and priority and trims text', () => {
    const r = validateCreateDefect({ title: ' t ', description: ' d ', componentId: 'c', severity: 'Major', priority: 'High' });
    expect(r).toEqual({
      ok: true,
      value: { title: 't', description: 'd', componentId: 'c', severity: 'Major', priority: 'High' },
    });
  });

  it('rejects a severity outside the four levels', () => {
    expect(validateCreateDefect({ title: 't', description: 'd', componentId: 'c', severity: 'Huge' }).ok).toBe(false);
  });

  it('rejects a priority outside the three levels', () => {
    expect(validateCreateDefect({ title: 't', description: 'd', componentId: 'c', priority: 'Urgent' }).ok).toBe(false);
  });

  it('exposes the offered levels', () => {
    expect(SEVERITIES).toEqual(['Critical', 'Major', 'Minor', 'Trivial']);
    expect(PRIORITIES).toEqual(['High', 'Medium', 'Low']);
  });
});
