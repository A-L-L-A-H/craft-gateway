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

// Command openapi-check compares the routes the server registers with the
// paths in the OpenAPI description.
//
// The description is maintained by hand, so it drifts from the router. This
// tool turns that into a ratchet: the baseline records which routes are not
// described yet, and the check fails when a route is added that the
// baseline does not account for. The baseline shrinks as paths are added to
// the description.
//
// Usage:
//
//	go run ./tools/openapi-check            # check against the baseline
//	go run ./tools/openapi-check --write    # rewrite the baseline
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"sort"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/A-L-L-A-H/craft-gateway/router"
)

// BaselinePath is where the set of undocumented routes is recorded.
const BaselinePath = "tools/openapi-check/baseline.json"

// The descriptions the routes are compared against. The console API and the
// relay API are described separately, because they answer different
// audiences: one is the administrative surface, the other is the
// OpenAI-compatible surface a client program talks to.
var specPaths = []string{
	"docs/openapi/api.json",
	"docs/openapi/relay.json",
}

type openAPIDoc struct {
	Paths map[string]json.RawMessage `json:"paths"`
}

// routeListPath is where the route list is written for the fill tool.
const routeListPath = "tools/openapi-check/routes.json"

// routeEntry names one route and the handler behind it.
type routeEntry struct {
	Path    string `json:"path"`
	Method  string `json:"method"`
	Handler string `json:"handler"`
}

// writeRouteList writes the routes with their handler names, so the fill tool
// can write a description for each of them.
func writeRouteList(routes map[string]bool, described map[string]bool) error {
	gin.SetMode(gin.ReleaseMode)
	engine := gin.New()
	router.SetRouter(engine, router.WebAssets{})

	entries := make([]routeEntry, 0, len(routes))
	for _, route := range engine.Routes() {
		path := normalizePath(route.Path)
		if !strings.HasPrefix(path, "/api") &&
			!strings.HasPrefix(path, "/v1") &&
			!strings.HasPrefix(path, "/v1beta") {
			continue
		}
		entries = append(entries, routeEntry{
			Path:    path,
			Method:  strings.ToLower(route.Method),
			Handler: route.Handler,
		})
	}
	sort.Slice(entries, func(i, j int) bool {
		if entries[i].Path == entries[j].Path {
			return entries[i].Method < entries[j].Method
		}
		return entries[i].Path < entries[j].Path
	})

	body, err := json.MarshalIndent(entries, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(routeListPath, append(body, '\n'), 0o644)
}

type baselineDoc struct {
	// Undocumented lists the routes the description does not cover yet.
	Undocumented []string `json:"undocumented"`
	// Note explains what the file is, so a reader does not delete it.
	Note string `json:"note"`
}

// normalizePath turns a router path into the form the description uses:
// the gin parameter syntax becomes the OpenAPI brace syntax, and a trailing
// slash is dropped.
func normalizePath(path string) string {
	path = strings.TrimSuffix(path, "/")
	path = strings.ReplaceAll(path, "/*", "/{wildcard}")
	segments := strings.Split(path, "/")
	for i, segment := range segments {
		if strings.HasPrefix(segment, ":") {
			segments[i] = "{param}"
		}
	}
	return strings.Join(segments, "/")
}

func main() {
	write := flag.Bool("write", false, "rewrite the baseline instead of checking it")
	list := flag.Bool("list", false, "write the route list the fill tool reads")
	flag.Parse()

	routes, err := registeredRoutes()
	if err != nil {
		fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
		os.Exit(1)
	}

	described, err := describedPaths()
	if err != nil {
		fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
		os.Exit(1)
	}

	var undocumented []string
	for route := range routes {
		if !described[route] {
			undocumented = append(undocumented, route)
		}
	}
	sort.Strings(undocumented)

	if *list {
		if err := writeRouteList(routes, described); err != nil {
			fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
			os.Exit(1)
		}
		fmt.Printf("openapi-check: wrote the route list to %s\n", routeListPath)
		return
	}

	if *write {
		doc := baselineDoc{
			Undocumented: undocumented,
			Note: "The routes the OpenAPI description does not cover yet. The check fails when a route appears that this file does not list, so the description cannot fall further behind. Run `go run ./tools/openapi-check --write` after adding the paths to the description.",
		}
		body, err := json.MarshalIndent(doc, "", "  ")
		if err != nil {
			fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
			os.Exit(1)
		}
		if err := os.WriteFile(BaselinePath, append(body, '\n'), 0o644); err != nil {
			fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
			os.Exit(1)
		}
		fmt.Printf("openapi-check: wrote %d undocumented routes to %s\n", len(undocumented), BaselinePath)
		return
	}

	known, err := baselineRoutes()
	if err != nil {
		fmt.Fprintf(os.Stderr, "openapi-check: %v\n", err)
		os.Exit(1)
	}

	var newRoutes []string
	for _, route := range undocumented {
		if !known[route] {
			newRoutes = append(newRoutes, route)
		}
	}

	if len(newRoutes) > 0 {
		fmt.Fprintf(os.Stderr, "openapi-check: %d route(s) are not in the OpenAPI description and not in the baseline:\n", len(newRoutes))
		for _, route := range newRoutes {
			fmt.Fprintf(os.Stderr, "  %s\n", route)
		}
		fmt.Fprintf(os.Stderr, "\nDescribe them in docs/openapi, then run:\n  go run ./tools/openapi-check --write\n")
		os.Exit(1)
	}

	fmt.Printf("openapi-check: %d routes, %d described, %d known gaps, no new drift\n", len(routes), len(described), len(undocumented))
}

// registeredRoutes collects the routes the router registers.
func registeredRoutes() (map[string]bool, error) {
	gin.SetMode(gin.ReleaseMode)
	engine := gin.New()
	router.SetRouter(engine, router.WebAssets{})

	routes := make(map[string]bool)
	for _, route := range engine.Routes() {
		path := normalizePath(route.Path)
		if !strings.HasPrefix(path, "/api") && !strings.HasPrefix(path, "/v1") {
			// Only the API surface is described.
			continue
		}
		routes[path] = true
	}
	return routes, nil
}

// describedPaths reads the paths out of every OpenAPI description.
func describedPaths() (map[string]bool, error) {
	paths := make(map[string]bool)
	for _, specPath := range specPaths {
		body, err := os.ReadFile(specPath)
		if err != nil {
			return nil, err
		}
		var doc openAPIDoc
		if err := json.Unmarshal(body, &doc); err != nil {
			return nil, err
		}
		for path := range doc.Paths {
			paths[normalizePath(path)] = true
		}
	}
	return paths, nil
}

// baselineRoutes reads the recorded gaps.
func baselineRoutes() (map[string]bool, error) {
	body, err := os.ReadFile(BaselinePath)
	if err != nil {
		return nil, err
	}
	var doc baselineDoc
	if err := json.Unmarshal(body, &doc); err != nil {
		return nil, err
	}
	routes := make(map[string]bool, len(doc.Undocumented))
	for _, route := range doc.Undocumented {
		routes[route] = true
	}
	return routes, nil
}
