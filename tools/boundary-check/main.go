/*
Copyright (C) 2023-2026 A-L-L-A-H
CRAFT — GATEWAY — E-ISP

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

See NOTICE for the origin of this project.
*/

// Command boundary-check keeps the feature folders from depending on each
// other in a circle.
//
// A feature that imports another feature is fine, as long as the other one
// does not import it back. A circle means the order of the modules decides
// what a file sees while it is read, and the build does not report it, so the
// risk is invisible.
//
// The check is a ratchet: the baseline records the circles that exist, and the
// check fails when a new one appears. The baseline shrinks as the circles are
// broken.
//
// Usage:
//
//	go run ./tools/boundary-check            # check against the baseline
//	go run ./tools/boundary-check --write    # rewrite the baseline
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// BaselinePath is where the set of circles is recorded.
const BaselinePath = "tools/boundary-check/baseline.json"

// WebRoot is the folder the features live in.
const WebRoot = "web/src/features"

type baselineDoc struct {
	// Circles lists the pairs of features that import each other.
	Circles []string `json:"circles"`
	// Note explains what the file is, so a reader does not delete it.
	Note string `json:"note"`
}

// featureImport matches an import of another feature.
var featureImport = regexp.MustCompile(`from '@/features/([^/]+)/`)

func main() {
	write := flag.Bool("write", false, "rewrite the baseline instead of checking it")
	flag.Parse()

	edges, err := readEdges()
	if err != nil {
		fmt.Fprintf(os.Stderr, "boundary-check: %v\n", err)
		os.Exit(1)
	}

	circles := findCircles(edges)
	sort.Strings(circles)

	if *write {
		doc := baselineDoc{
			Circles: circles,
			Note: "The pairs of features that import each other. The check fails when a new pair appears, so the features cannot start depending on each other in a circle again. Run `go run ./tools/boundary-check --write` after breaking a pair.",
		}
		body, err := json.MarshalIndent(doc, "", "  ")
		if err != nil {
			fmt.Fprintf(os.Stderr, "boundary-check: %v\n", err)
			os.Exit(1)
		}
		if err := os.WriteFile(BaselinePath, append(body, '\n'), 0o644); err != nil {
			fmt.Fprintf(os.Stderr, "boundary-check: %v\n", err)
			os.Exit(1)
		}
		fmt.Printf("boundary-check: wrote %d circle(s) to %s\n", len(circles), BaselinePath)
		return
	}

	known, err := readBaseline()
	if err != nil {
		fmt.Fprintf(os.Stderr, "boundary-check: %v\n", err)
		os.Exit(1)
	}

	var newCircles []string
	for _, circle := range circles {
		if !known[circle] {
			newCircles = append(newCircles, circle)
		}
	}

	if len(newCircles) > 0 {
		fmt.Fprintf(os.Stderr, "boundary-check: %d feature pair(s) now import each other:\n", len(newCircles))
		for _, circle := range newCircles {
			fmt.Fprintf(os.Stderr, "  %s\n", circle)
		}
		fmt.Fprintf(os.Stderr, "\nBreak the circle, or record it:\n  go run ./tools/boundary-check --write\n")
		os.Exit(1)
	}

	fmt.Printf("boundary-check: %d features, %d pair(s) import each other, no new circle\n",
		len(edges), len(circles))
}

// readEdges reads which feature imports which other feature.
func readEdges() (map[string]map[string]bool, error) {
	edges := map[string]map[string]bool{}
	err := filepath.Walk(WebRoot, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if info.IsDir() {
			if strings.HasPrefix(info.Name(), "__") {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".ts") && !strings.HasSuffix(path, ".tsx") {
			return nil
		}
		relative, err := filepath.Rel(WebRoot, path)
		if err != nil {
			return err
		}
		parts := strings.Split(filepath.ToSlash(relative), "/")
		if len(parts) < 2 {
			return nil
		}
		own := parts[0]

		source, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		for _, match := range featureImport.FindAllStringSubmatch(string(source), -1) {
			other := match[1]
			if other == own {
				continue
			}
			if edges[own] == nil {
				edges[own] = map[string]bool{}
			}
			edges[own][other] = true
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return edges, nil
}

// findCircles returns the pairs of features that import each other.
func findCircles(edges map[string]map[string]bool) []string {
	var circles []string
	for from, targets := range edges {
		for to := range targets {
			if from == to {
				continue
			}
			if edges[to][from] {
				circles = append(circles, from+" <-> "+to)
			}
		}
	}
	return circles
}

// readBaseline reads the recorded circles.
func readBaseline() (map[string]bool, error) {
	body, err := os.ReadFile(BaselinePath)
	if err != nil {
		return nil, err
	}
	var doc baselineDoc
	if err := json.Unmarshal(body, &doc); err != nil {
		return nil, err
	}
	known := make(map[string]bool, len(doc.Circles))
	for _, circle := range doc.Circles {
		known[circle] = true
	}
	return known, nil
}
