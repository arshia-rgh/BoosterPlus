package catalog

import (
	"regexp"
	"strings"

	"entgo.io/ent/dialect/sql"
)

var likeEscapes = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// LikeText lowers a term and makes its LIKE wildcards literal.
func LikeText(term string) string { return likeEscapes.Replace(strings.ToLower(term)) }

// SameText compares a quoted column with free text in any letter case, without
// the spaces around either.
func SameText(column, value string) *sql.Predicate {
	return sql.ExprP("LOWER(TRIM("+column+")) = ?", strings.ToLower(strings.TrimSpace(value)))
}

// RankMatches also accepts a division or points: "Epic" finds "epic IV" and
// "Mythic" finds "Mythic 25★", but "Ace" does not find "Ace Master", which is
// another rank.
func RankMatches(column, rank string) *sql.Predicate {
	return sql.ExprP("LOWER("+column+") REGEXP ?", divisionOf(rank))
}

// divisionOf uses only syntax that TiDB (Go) and MySQL (ICU) read the same way.
func divisionOf(rank string) string {
	return "^ *" + regexp.QuoteMeta(strings.ToLower(strings.TrimSpace(rank))) + "( +[ivx]+)?( +[0-9].*)? *$"
}
