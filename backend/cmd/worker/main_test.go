package main

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

func TestPoolSizeFollowsDatabaseMaxOpenConns(t *testing.T) {
	for configured, want := range map[int]int{0: jobs.PoolSize, 1: 1, 30: 30, 200: 200} {
		if got := poolSize(configured); got != want {
			t.Errorf("poolSize(%d) = %d, want %d", configured, got, want)
		}
	}
	if minimum := 3*len(jobs.Lanes) + 13; jobs.PoolSize < minimum {
		t.Fatalf("default pool %d is below %d (three per lane, nine maintenance loops, and the bot's delivery, commands and two tasks)", jobs.PoolSize, minimum)
	}
}
