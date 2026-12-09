const LIST_SIZE = 150;

function calcPoints(rank) {
  const top = 500;
  const bottom = 10;

  if (rank >= LIST_SIZE) {
    return bottom;
  }

  return Math.round(top * Math.pow(bottom / top, (rank - 1) / (LIST_SIZE - 1)) * 100) / 100;
}

// Find points, players, leaderboard ranks
async function loadStandings() {
  const [playersResult, recordsResult, levelsResult] = await Promise.all([
    db.from("players").select("id, display_name, avatar_url, banner_url"),
    db.from("records").select("player_id, levels(rank)"),
    db.from("levels").select("id", { count: "exact", head: true })
  ]);

  if (playersResult.error || recordsResult.error) {
    console.log(playersResult.error, recordsResult.error);
    return null;
  }

  // Add up points and completions for each player
  const totals = {};

  recordsResult.data.forEach(function (record) {
    if (!record.levels) {
      return;
    }

    if (!totals[record.player_id]) {
      totals[record.player_id] = { points: 0, completed: 0 };
    }

    totals[record.player_id].points += calcPoints(record.levels.rank);
    totals[record.player_id].completed += 1;
  });

  // Only players with at least one record are ranked
  const standings = playersResult.data
    .filter(function (player) {
      return totals[player.id];
    })
    .map(function (player) {
      return {
        id: player.id,
        display_name: player.display_name,
        avatar_url: player.avatar_url,
        banner_url: player.banner_url,
        points: Math.round(totals[player.id].points * 100) / 100,
        completed: totals[player.id].completed
      };
    });

  // Most points first
  standings.sort(function (a, b) {
    return b.points - a.points || a.display_name.localeCompare(b.display_name);
  });

  standings.forEach(function (player, index) {
    if (index > 0 && player.points === standings[index - 1].points) {
      player.rank = standings[index - 1].rank;
    } else {
      player.rank = index + 1;
    }
  });

  return { standings: standings, totalLevels: levelsResult.count || 0 };
}
