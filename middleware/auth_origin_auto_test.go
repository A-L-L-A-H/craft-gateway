package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/A-L-L-A-H/craft-gateway/common"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

// runAutoOriginGuardRequest issues a refresh call through the origin guard
// with auto cookie mode active, from a peer that is either trusted or not.
func runAutoOriginGuardRequest(t *testing.T, origin, forwardedProto, remoteAddr string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/api/user/auth/refresh", SessionCookieOriginGuard(), func(c *gin.Context) {
		c.Status(http.StatusNoContent)
	})
	request := httptest.NewRequest(http.MethodPost, "http://panel.example.com/api/user/auth/refresh", nil)
	request.Host = "panel.example.com"
	request.RemoteAddr = remoteAddr
	if origin != "" {
		request.Header.Set("Origin", origin)
	}
	if forwardedProto != "" {
		request.Header.Set("X-Forwarded-Proto", forwardedProto)
	}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func enableAutoMode(t *testing.T) {
	t.Helper()
	previousAuto := common.SessionCookieAutoMode
	previousSecure := common.SessionCookieSecure
	previousTrustedURLs := common.SessionCookieTrustedURLs
	previousPrefixes := common.TrustedProxyCIDRs

	prefixes, err := common.ResolveTrustedProxyPrefixes([]string{"10.0.0.0/8"})
	assert.NoError(t, err)

	common.SessionCookieAutoMode = true
	common.SessionCookieSecure = false
	common.SessionCookieTrustedURLs = nil
	common.TrustedProxyCIDRs = prefixes

	t.Cleanup(func() {
		common.SessionCookieAutoMode = previousAuto
		common.SessionCookieSecure = previousSecure
		common.SessionCookieTrustedURLs = previousTrustedURLs
		common.TrustedProxyCIDRs = previousPrefixes
	})
}

func TestSessionCookieOriginGuardAutoModeAcceptsProxyReportedHTTPS(t *testing.T) {
	enableAutoMode(t)

	// The proxy terminated TLS and reports https, so the browser origin and
	// the request origin agree on https.
	response := runAutoOriginGuardRequest(t, "https://panel.example.com", "https", "10.0.0.5:44444")
	assert.Equal(t, http.StatusNoContent, response.Code)
}

func TestSessionCookieOriginGuardAutoModeRejectsMismatchedOrigin(t *testing.T) {
	enableAutoMode(t)

	response := runAutoOriginGuardRequest(t, "https://evil.example.com", "https", "10.0.0.5:44444")
	assert.Equal(t, http.StatusForbidden, response.Code)
}

func TestSessionCookieOriginGuardAutoModeRejectsUntrustedForwardedProto(t *testing.T) {
	enableAutoMode(t)

	// A client that is not the proxy cannot claim https for itself.
	response := runAutoOriginGuardRequest(t, "https://panel.example.com", "https", "203.0.113.10:44444")
	assert.Equal(t, http.StatusForbidden, response.Code)
}

func TestSessionCookieOriginGuardAutoModeRejectsMissingOrigin(t *testing.T) {
	enableAutoMode(t)

	response := runAutoOriginGuardRequest(t, "", "https", "10.0.0.5:44444")
	assert.Equal(t, http.StatusForbidden, response.Code)
}

func TestSessionCookieOriginGuardAutoModeAcceptsExplicitTrustedOrigin(t *testing.T) {
	enableAutoMode(t)
	common.SessionCookieTrustedURLs = []string{"https://admin.example.com"}

	response := runAutoOriginGuardRequest(t, "https://admin.example.com", "https", "10.0.0.5:44444")
	assert.Equal(t, http.StatusNoContent, response.Code)
}
