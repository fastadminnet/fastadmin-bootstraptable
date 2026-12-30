'use strict';

// Run with node --test test/toggle-all-columns.test.js (jquery@3.7.1, jsdom@26.1.0).
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInContext } = require('node:vm');
const jquery = require('jquery');
const { JSDOM } = require('jsdom');

function makeTable(t, file, options) {
    const dom = new JSDOM('<!doctype html><table></table>', { runScripts: 'outside-only' });
    t.after(() => dom.window.close());
    const $ = jquery(dom.window);
    runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), dom.getInternalVMContext(), { filename: file });
    return $('table').bootstrapTable({
        columns: [{ field: 'id', title: 'ID' }, { field: 'name', title: 'Name', visible: false }],
        data: [{ id: 42, name: 'Ada' }],
        ...options
    });
}

function checkColumns($table, visible, hidden, cells) {
    assert.deepEqual(Array.from($table.bootstrapTable('getVisibleColumns'), c => c.field), visible);
    assert.deepEqual(Array.from($table.bootstrapTable('getHiddenColumns'), c => c.field), hidden);
    assert.deepEqual(Array.from($table.find('thead th'), th => th.dataset.field), visible);
    assert.deepEqual(Array.from($table.find('tbody td'), td => td.textContent.trim()), cells);
}

for (const file of ['src/bootstrap-table.js', 'dist/bootstrap-table.js', 'dist/bootstrap-table.min.js']) {
    test(`${file}: showAllColumns restores initially hidden columns without a chooser`, t => {
        const $table = makeTable(t, file);
        checkColumns($table, ['id'], ['name'], ['42']);
        assert.equal($table.bootstrapTable('showAllColumns'), $table);
        checkColumns($table, ['id', 'name'], [], ['42', 'Ada']);
    });

    test(`${file}: hideAllColumns and showAllColumns keep the chooser in sync`, t => {
        const $table = makeTable(t, file, { showColumns: true, minimumCountColumns: 2 });
        const $items = $table.closest('.bootstrap-table').find('.keep-open input');
        assert.equal($items.length, 2);
        assert.equal($items.filter(':checked').length, 1);

        assert.equal($table.bootstrapTable('hideAllColumns'), $table);
        checkColumns($table, [], ['id', 'name'], []);
        assert.equal($items.filter(':checked').length, 0);
        assert.equal($items.filter(':disabled').length, 0);

        $table.bootstrapTable('showAllColumns');
        checkColumns($table, ['id', 'name'], [], ['42', 'Ada']);
        assert.equal($items.filter(':checked:disabled').length, 2);
    });

    test(`${file}: individual column methods still affect only the requested field`, t => {
        const $table = makeTable(t, file, { showColumns: true });
        $table.bootstrapTable('showColumn', 'name');
        $table.bootstrapTable('hideColumn', 'id');
        checkColumns($table, ['name'], ['id'], ['Ada']);
    });
}
