/**
 * onEdit 統合版（A列＝チェック、B列＝日付、C列＝名前、E列＝セレクトボックス）
 * ------------------------------------------------------------------
 * ① 予定表の A列チェック → 入庫済みへ移動（削除前に1行追加）
 * ② 入庫済みの A列チェック → 予定表へ戻す（通常追加）
 * ③ 予定表の E列編集 → ソート後にカーソルを E列へ戻す（PCのみ）
 *
 * ★ B列編集時の「ソート後カーソル復帰処理」は削除済み（要望対応）
 * ★ ソート後は行が動くため、カーソル復帰処理は
 *   ソート前の行データを保持して位置特定する必要がある。
 */
function onEdit(e) {

  // ▼ 編集されたシート・セル情報を取得
  const sheet = e.source.getActiveSheet();
  const sheetName = sheet.getName();

  // ▼ シート名（固定）
  const yoteiSheetName = "予定表";     // メインシート
  const doneSheetName = "入庫済み";    // 完了シート

  // ▼ 編集された行・列
  const row = e.range.getRow();
  const col = e.range.getColumn();

  // ▼ シートの最終列（列数）
  const lastCol = sheet.getLastColumn();


  // ============================================================
  // ① 予定表の A列チェック → 入庫済みへ移動（確認ダイアログなし）
  // ============================================================
  if (sheetName === yoteiSheetName && col === 1 && row >= 2) {

    const checked = e.range.getValue() === true;
    if (!checked) return; // チェックが外れた場合は何もしない

    const doneSheet = e.source.getSheetByName(doneSheetName);

    // ▼ 行データ取得（移動元の行）
    const rowData = sheet.getRange(row, 1, 1, lastCol).getValues()[0];

    // ▼ A列チェックを false に戻す（移動先でチェック済みにならないように）
    rowData[0] = false;

    // ▼ 入庫済みの最終行へ追加
    const doneLastRow = doneSheet.getLastRow();
    doneSheet.getRange(doneLastRow + 1, 1, 1, lastCol).setValues([rowData]);

    // ▼ 削除前に1行追加（行ずれ防止）
    sheet.insertRowAfter(row);

    // ▼ 元の行を削除
    sheet.deleteRow(row);

    // ▼ 両シートをソート
    autoSortSheet(sheet);
    autoSortSheet(doneSheet);
  }


  // ============================================================
  // ② 入庫済みの A列チェック → 予定表へ戻す（確認ダイアログなし）
  // ============================================================
  if (sheetName === doneSheetName && col === 1 && row >= 2) {

    const checked = e.range.getValue() === true;
    if (!checked) return;

    const yoteiSheet = e.source.getSheetByName(yoteiSheetName);

    // ▼ 行データ取得
    const rowData = sheet.getRange(row, 1, 1, lastCol).getValues()[0];

    // ▼ A列チェックを false に戻す
    rowData[0] = false;

    // ▼ 予定表の最終行へ追加
    const yoteiLastRow = yoteiSheet.getLastRow();
    yoteiSheet.getRange(yoteiLastRow + 1, 1, 1, lastCol).setValues([rowData]);

    // ▼ 入庫済み側の行を削除
    sheet.deleteRow(row);

    // ▼ 両シートをソート
    autoSortSheet(sheet);
    autoSortSheet(yoteiSheet);
  }


  // ============================================================
  // ③ 予定表の F列編集 → ソート後にカーソル復帰（PCのみ）
  // ============================================================
  if (sheetName === yoteiSheetName && col === 6 && row >= 2) {

    const startRowIndex = 2;       // データ開始行
    const lastRow = sheet.getLastRow();

    // ▼ ソート前の行データを保持（移動後の位置特定用）
    const originalRowValues = sheet.getRange(row, 1, 1, lastCol).getValues()[0];

    // ▼ ソート実行（B列の日付降順。日付以外は下）
    autoSortSheet(sheet);

    // ▼ ソート後の全データを取得
    const afterData = sheet.getRange(startRowIndex, 1, lastRow - startRowIndex + 1, lastCol).getValues();

    // ▼ 移動後の行番号を検索
    let newRow = null;
    for (let i = 0; i < afterData.length; i++) {
      if (JSON.stringify(afterData[i]) === JSON.stringify(originalRowValues)) {
        newRow = startRowIndex + i;
        break;
      }
    }

    // ▼ PCのみカーソル移動（スマホは setActiveRange が無効）
    if (newRow) {
      sheet.setActiveRange(sheet.getRange(newRow, 6)); // ★F列へカーソル復帰
    }
  }

}


/**
 * 任意シートを B列の日付で降順ソートする（汎用関数）
 * ------------------------------------------------------------------
 * A列チェック時の移動処理で使用。見出し行（1行目）は対象外。
 * 日付は新しいものが上。空欄・「未定」など日付でない値は日付行の下へ回す。
 *
 * シート標準の降順ソートは「未定」などの文字列を日付より上に置くため使わない。
 */
function autoSortSheet(sheet) {

  const startRow = 2;
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();

  if (lastRow <= startRow) return;

  const range = sheet.getRange(startRow, 1, lastRow - startRow + 1, lastCol);
  const values = range.getValues();

  values.sort(function (a, b) {
    const ta = dateSortKey_(a[1]);
    const tb = dateSortKey_(b[1]);
    if (ta !== null && tb !== null) return tb - ta;
    if (ta !== null) return -1;
    if (tb !== null) return 1;
    return 0;
  });

  range.setValues(values);
}

/**
 * B列の値をソート用の数値にする。日付でなければ null。
 */
function dateSortKey_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') {
    const t = value.getTime();
    return isNaN(t) ? null : t;
  }
  if (typeof value === 'number' && isFinite(value) && value !== 0) {
    return value;
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})/);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
    }
  }
  return null;
}
