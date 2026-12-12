package common

import (
	"net"
	"net/http"
	"strings"
)

// CRAFT — GATEWAY — E-ISP.
//
// One codebase serves several labelled deployments. The visible product name
// follows the domain the request arrived on: a deployment on avatar.net.id
// presents itself as Avatar, one on craft.e-isp.id as Craft E-ISP, and any
// other host falls back to the default product name.
//
// The mapping is data, not code, so a new deployment gets its own label by
// adding one line to the table below.

// DefaultBrandName is the product name used when the host matches no domain
// in the brand table.
const DefaultBrandName = "Craft Gateway"

// DefaultBrandTagline is the short line shown with the default name.
const DefaultBrandTagline = "An AI gateway for models, applications, and agents"

// BrandDomain binds a hostname to the name that deployment presents.
type BrandDomain struct {
	// Domain is the hostname to match, without a port.
	Domain string
	// Name is the product name shown for that hostname.
	Name string
	// Tagline is the short line shown next to the name. Optional.
	Tagline string
}

// BrandDomains maps the deployment hostnames to their product names.
//
// The order matters: the first matching entry wins, so a more specific
// hostname is listed before a broader one.
var BrandDomains = []BrandDomain{
	{Domain: "avatar.net.id", Name: "Avatar", Tagline: DefaultBrandTagline},
	{Domain: "www.avatar.net.id", Name: "Avatar", Tagline: DefaultBrandTagline},
	{Domain: "craft.e-isp.id", Name: "Craft E-ISP", Tagline: DefaultBrandTagline},
	{Domain: "www.craft.e-isp.id", Name: "Craft E-ISP", Tagline: DefaultBrandTagline},
	{Domain: "gateway.e-isp.id", Name: "Craft Gateway", Tagline: DefaultBrandTagline},
	{Domain: "www.gateway.e-isp.id", Name: "Craft Gateway", Tagline: DefaultBrandTagline},
}

// BrandForHost returns the brand that belongs to a hostname. The hostname is
// matched exactly against the table, first with a leading "www." removed so
// that both forms of a domain resolve to the same brand.
func BrandForHost(host string) (BrandDomain, bool) {
	hostname := NormalizeHostname(host)
	if hostname == "" {
		return BrandDomain{}, false
	}
	for _, brand := range BrandDomains {
		if brand.Domain == hostname {
			return brand, true
		}
	}
	// A subdomain that is not in the table falls back to its parent domain.
	for _, brand := range BrandDomains {
		if strings.HasSuffix(hostname, "."+brand.Domain) {
			return brand, true
		}
	}
	return BrandDomain{}, false
}

// NormalizeHostname strips the port and lowercases a Host header value.
func NormalizeHostname(host string) string {
	host = strings.TrimSpace(host)
	if host == "" {
		return ""
	}
	// A host header may carry an IPv6 literal in brackets.
	if strings.HasPrefix(host, "[") {
		if end := strings.Index(host, "]"); end != -1 {
			return strings.ToLower(host[1:end])
		}
	}
	if hostname, _, err := net.SplitHostPort(host); err == nil {
		host = hostname
	}
	host = strings.TrimSuffix(host, ".")
	return strings.ToLower(host)
}

// RequestBrand returns the brand for the host a request arrived on. It reads
// the forwarded host first, because behind a reverse proxy the Host header
// carries the public domain, and falls back to the request host.
func RequestBrand(request *http.Request) (BrandDomain, bool) {
	if request == nil {
		return BrandDomain{}, false
	}
	for _, header := range []string{"X-Forwarded-Host", "X-Original-Host"} {
		forwarded := strings.TrimSpace(request.Header.Get(header))
		if forwarded == "" {
			continue
		}
		// A forwarded host may be a comma separated chain; the first entry is
		// the host the client asked for.
		first, _, _ := strings.Cut(forwarded, ",")
		if brand, ok := BrandForHost(first); ok {
			return brand, true
		}
	}
	if brand, ok := BrandForHost(request.Host); ok {
		return brand, true
	}
	return BrandDomain{}, false
}

// DisplayNameForRequest returns the product name to show for a request. It
// prefers the domain brand and falls back to the configured system name.
func DisplayNameForRequest(request *http.Request) string {
	if brand, ok := RequestBrand(request); ok {
		return brand.Name
	}
	return SystemName
}

// TaglineForRequest returns the short line that belongs to the brand of the
// host the request arrived on. It is empty when the host has no brand of its
// own, so the interface falls back to its own default wording.
func TaglineForRequest(request *http.Request) string {
	if brand, ok := RequestBrand(request); ok {
		return brand.Tagline
	}
	return ""
}
