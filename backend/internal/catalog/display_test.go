package catalog

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestDisplayValueCoversEveryTypeAndNeverShowsAKey(t *testing.T) {
	t.Parallel()
	refs := map[string]Reference{"ranks": {Key: "ranks", Kind: "rank", Options: []Option{{Key: "option_18", Label: "Epic III"}}}}
	options := []Option{{Key: "solo", Label: "Solo queue"}, {Key: "duo", Label: "Duo queue"}, {Key: "blank"}}
	for _, scenario := range []struct {
		name  string
		field Field
		raw   string
		want  string
	}{
		{"select", Field{Type: "select", Options: options}, `"solo"`, "Solo queue"},
		{"radio", Field{Type: "radio", Options: options}, `"duo"`, "Duo queue"},
		{"rank from reference", Field{Type: "rank", Reference: "ranks"}, `"option_18"`, "Epic III"},
		{"unknown option", Field{Type: "select", Options: options}, `"option_99"`, NotAvailable},
		{"unlabelled option", Field{Type: "select", Options: options}, `"blank"`, NotAvailable},
		{"reference missing", Field{Type: "rank", Reference: "gone"}, `"option_18"`, NotAvailable},
		{"malformed select", Field{Type: "select", Options: options}, `true`, NotAvailable},
		{"multiselect", Field{Type: "multiselect", Options: options}, `["solo","duo"]`, "Solo queue, Duo queue"},
		{"multiselect with lost option", Field{Type: "multiselect", Options: options}, `["solo","option_7"]`, "Solo queue, " + NotAvailable},
		{"multiselect empty", Field{Type: "multiselect", Options: options}, `[]`, ""},
		{"boolean yes", Field{Type: "boolean"}, `true`, "Yes"},
		{"boolean no", Field{Type: "boolean"}, `false`, "No"},
		{"boolean malformed", Field{Type: "boolean"}, `"true"`, NotAvailable},
		{"integer unit", Field{Type: "integer", Unit: "stars"}, `"5"`, "5 stars"},
		{"integer no unit", Field{Type: "integer"}, `"5"`, "5"},
		{"decimal percent", Field{Type: "decimal", Unit: "%"}, `"12.5"`, "12.5%"},
		{"number malformed", Field{Type: "integer", Unit: "stars"}, `"lots"`, NotAvailable},
		{"win rate any", Field{Type: "win_rate"}, `"any"`, "No win-rate preference"},
		{"win rate range", Field{Type: "win_rate"}, `"range:60:70.5"`, "Between 60–70.5%"},
		{"win rate below", Field{Type: "win_rate"}, `"below:50"`, "Below 50%"},
		{"win rate above", Field{Type: "win_rate"}, `"above:80"`, "Above 80%"},
		{"win rate exact", Field{Type: "win_rate"}, `"exact:100"`, "Exactly 100%"},
		{"win rate legacy", Field{Type: "win_rate"}, `"85.125"`, "85.125% (previous request)"},
		{"win rate legacy field", Field{Key: "requested_win_rate", Type: "decimal", Unit: "%", Min: "0", Max: "100"}, `"85"`, "85% (previous request)"},
		{"win rate invalid", Field{Type: "win_rate"}, `"range:70:60"`, NotAvailable},
		{"win rate over limit", Field{Type: "win_rate"}, `"101"`, NotAvailable},
		{"cosmetics", Field{Type: "cosmetics", Options: options}, `{"groups":[{"category":"solo","count":"2","names":["Aurora","Zilong"]},{"category":"duo","count":"1","names":["Nana"]}]}`, "Solo queue: 2, Aurora, Zilong; Duo queue: 1, Nana"},
		{"cosmetics lost category", Field{Type: "cosmetics", Options: options}, `{"groups":[{"category":"option_3","count":"1","names":["Nana"]}]}`, NotAvailable + ": 1, Nana"},
		{"cosmetics malformed", Field{Type: "cosmetics", Options: options}, `"solo"`, NotAvailable},
		{"short text verbatim", Field{Type: "short_text"}, `"option_18"`, "option_18"},
		{"long text keeps lines", Field{Type: "long_text"}, `"line one\nline two"`, "line one\nline two"},
		{"attachment", Field{Type: "attachment"}, `["0192"]`, "Image attached"},
		{"unknown type", Field{Type: "future"}, `"x"`, NotAvailable},
		{"unanswered", Field{Type: "select", Options: options}, `""`, ""},
		{"null", Field{Type: "boolean"}, `null`, ""},
	} {
		if got := DisplayValue(scenario.field, json.RawMessage(scenario.raw), refs); got != scenario.want {
			t.Errorf("%s: got %q, want %q", scenario.name, got, scenario.want)
		}
	}
}

func TestSharedFieldsGroupsPublicNamesAndPutsGameIDsFirst(t *testing.T) {
	t.Parallel()
	c := Configuration{References: []Reference{
		{Key: "ranks", Kind: "rank", Options: []Option{{Key: "option_18", Label: "Epic III"}, {Key: "option_20", Label: "Legend V"}}},
		{Key: "regions", Kind: "region", Options: []Option{{Key: "eu", Label: "Europe"}}},
	}}
	service := ServiceDefinition{
		Fields: []Field{
			{Key: "from_rank", Label: "Starting rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
			{Key: "from_units", Label: "Current stars", Type: "integer", Unit: "stars", Stage: "estimate"},
			{Key: "to_rank", Label: "Target rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
			{Key: "region", Label: "Region", Type: "select", Reference: "regions", Stage: "estimate"},
			{Key: "stream", Label: "Stream", Type: "boolean", Stage: "estimate"},
			{Key: "instructions", Label: "Instructions", Type: "long_text", Stage: "order"},
			{Key: "player_id", Label: "MLBB User ID", Type: "short_text", Stage: "fulfillment"},
			{Key: "private", Label: "Not shared", Type: "short_text", Stage: "order"},
		},
		Rules:       []Rule{{Kind: "progression", From: "from_rank", To: "to_rank", FromUnits: "from_units"}},
		Fulfillment: &FulfillmentPolicy{ShareFields: []string{"from_rank", "from_units", "to_rank", "region", "stream", "instructions", "player_id", "unanswered"}},
	}
	answers := Answers{
		"from_rank": json.RawMessage(`"option_18"`), "from_units": json.RawMessage(`"2"`), "to_rank": json.RawMessage(`"option_20"`),
		"region": json.RawMessage(`"eu"`), "stream": json.RawMessage(`true`), "instructions": json.RawMessage(`"Evenings"`),
		"player_id": json.RawMessage(`"123"`), "private": json.RawMessage(`"secret"`),
	}
	fields := SharedFields(c, service, answers)
	got := []string{}
	for _, field := range fields {
		got = append(got, field.Group+"/"+field.Key+"="+field.Display)
	}
	want := "goal/from_rank=Epic III|goal/from_units=2 stars|goal/to_rank=Legend V|player/player_id=123|player/region=Europe|options/stream=Yes|notes/instructions=Evenings"
	if strings.Join(got, "|") != want {
		t.Fatalf("got %s", strings.Join(got, "|"))
	}
	if legacy := SharedFields(c, ServiceDefinition{Fields: service.Fields}, answers); len(legacy) != 0 {
		t.Fatal("shared without a fulfillment policy")
	}
}

func historicalRelease(fields []Field, rules []Rule) Release {
	return Release{Configuration: Configuration{Services: []ServiceDefinition{{Key: "boost", Fields: fields, Rules: rules}}}}
}

func TestRejectedOldAnswerCannotHideARequiredGameID(t *testing.T) {
	t.Parallel()
	shown := func(values ...string) *Condition { return &Condition{Op: "in", Field: "mode", Values: values} }
	release := func(condition *Condition) Release {
		return historicalRelease([]Field{
			{Key: "mode", Type: "select", Stage: "estimate", Options: []Option{{Key: "solo", Label: "Solo"}, {Key: "duo", Label: "Duo"}}},
			{Key: "player", Label: "Player ID", Type: "short_text", Stage: "fulfillment", Required: true, MaxLength: 40, VisibleWhen: condition},
			{Key: "extra", Label: "Extra", Type: "short_text", Stage: "fulfillment", MaxLength: 40, VisibleWhen: condition},
		}, nil)
	}
	old := json.RawMessage(`"retired_option"`)
	// True on the stored answer: required, and the customer can supply it.
	validated := ValidateFulfillmentDetails(release(shown("retired_option")), "boost", "", "", Answers{"mode": old})
	if len(validated.Issues) != 1 || validated.Issues[0].Path != "player" {
		t.Fatalf("hidden ID not required, or the old answer blocks: %+v", validated.Issues)
	}
	validated = ValidateFulfillmentDetails(release(shown("retired_option")), "boost", "", "", Answers{"mode": old, "player": json.RawMessage(`"123"`)})
	if len(validated.Issues) != 0 || string(validated.Answers["player"]) != `"123"` {
		t.Fatalf("supplied ID lost: %+v", validated)
	}
	validated = ValidateFulfillmentDetails(release(shown("retired_option")), "boost", "", "", Answers{"mode": old, "player": json.RawMessage(`true`)})
	if len(validated.Issues) != 1 || validated.Issues[0].Path != "player" {
		t.Fatalf("supplied value skipped validation: %+v", validated.Issues)
	}
	// False on the stored answer: hidden, so nothing can block work for good.
	validated = ValidateFulfillmentDetails(release(shown("solo")), "boost", "", "", Answers{"mode": old})
	if len(validated.Issues) != 0 {
		t.Fatalf("a field nobody can see blocked work: %+v", validated.Issues)
	}
	// A required-when on the stored answer works the same way.
	optional := release(nil)
	optional.Configuration.Services[0].Fields[1].Required = false
	optional.Configuration.Services[0].Fields[1].RequiredWhen = shown("retired_option")
	if validated = ValidateFulfillmentDetails(optional, "boost", "", "", Answers{"mode": old}); len(validated.Issues) != 1 {
		t.Fatalf("required-when ignored: %+v", validated.Issues)
	}
	optional.Configuration.Services[0].Fields[1].RequiredWhen = shown("solo")
	if validated = ValidateFulfillmentDetails(optional, "boost", "", "", Answers{"mode": old}); len(validated.Issues) != 0 {
		t.Fatalf("false required-when blocked work: %+v", validated.Issues)
	}
	// A dependency through a stored earlier answer is read too.
	chain := release(shown("retired_option"))
	chain.Configuration.Services[0].Fields = append(chain.Configuration.Services[0].Fields,
		Field{Key: "chained", Type: "short_text", Stage: "order", MaxLength: 40, VisibleWhen: shown("retired_option")},
		Field{Key: "zone", Label: "Zone ID", Type: "short_text", Stage: "fulfillment", Required: true, MaxLength: 40, VisibleWhen: &Condition{Op: "in", Field: "chained", Values: []string{"x"}}})
	validated = ValidateFulfillmentDetails(chain, "boost", "", "", Answers{"mode": old, "player": json.RawMessage(`"1"`), "chained": json.RawMessage(`"x"`)})
	if len(validated.Issues) != 1 || validated.Issues[0].Path != "zone" {
		t.Fatalf("chained ID: %+v", validated.Issues)
	}
	if validated = ValidateFulfillmentDetails(chain, "boost", "", "", Answers{"mode": old, "player": json.RawMessage(`"1"`), "chained": json.RawMessage(`"y"`)}); len(validated.Issues) != 0 {
		t.Fatalf("false chained condition blocked work: %+v", validated.Issues)
	}
	// A valid answer that really hides the field still hides it.
	if validated = ValidateFulfillmentDetails(release(shown("solo")), "boost", "", "", Answers{"mode": json.RawMessage(`"duo"`)}); len(validated.Issues) != 0 {
		t.Fatalf("hidden field required: %+v", validated.Issues)
	}
}

func TestRulesReadingAGameIDStayEnforcedOnThatField(t *testing.T) {
	t.Parallel()
	number := func(key, stage string) Field {
		return Field{Key: key, Label: key, Type: "integer", Stage: stage, Min: "0", Max: "100", Step: "1"}
	}
	release := historicalRelease([]Field{number("low", "fulfillment"), number("high", "order"), number("a", "order"), number("b", "order")}, []Rule{
		{Key: "order", Kind: "ordered_numbers", From: "low", To: "high", Message: "Low must not exceed high."},
		{Key: "old", Kind: "ordered_numbers", From: "a", To: "b", Message: "Old rule."},
	})
	answer := func(low, high string) Answers {
		return Answers{"low": json.RawMessage(`"` + low + `"`), "high": json.RawMessage(`"` + high + `"`), "a": json.RawMessage(`"9"`), "b": json.RawMessage(`"1"`)}
	}
	validated := ValidateFulfillmentDetails(release, "boost", "", "", answer("50", "10"))
	if len(validated.Issues) != 1 || validated.Issues[0].Path != "low" || validated.Issues[0].Message != "Low must not exceed high." {
		t.Fatalf("rule not moved to the later field: %+v", validated.Issues)
	}
	if validated = ValidateFulfillmentDetails(release, "boost", "", "", answer("5", "10")); len(validated.Issues) != 0 {
		t.Fatalf("customer could not fix the rule, or an old-only rule blocked: %+v", validated.Issues)
	}
}
