// Match detector
function matchesSearch(name, rank, term) {
  const t = term.trim().toLowerCase().replace(/^#/, "");

  if (t === "") {
    return true;
  }

  if (name.includes(t)) {
    return true;
  }

  // A number only matches a rank exactly
  return /^\d+$/.test(t) && String(rank) === t;
}

// Hide the rows that don't match
function setupSearch(inputId, rowSelector) {
  const input = document.getElementById(inputId);
  if (!input) {
    return;
  }

  input.addEventListener("input", function () {
    document.querySelectorAll(rowSelector).forEach(function (row) {
      row.hidden = !matchesSearch(row.dataset.name, row.dataset.rank, input.value);
    });
  });
}
