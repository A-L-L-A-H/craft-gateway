package controller

import (
	"errors"
	"fmt"

	"github.com/A-L-L-A-H/craft-gateway/common"
	"github.com/A-L-L-A-H/craft-gateway/i18n"
	"github.com/A-L-L-A-H/craft-gateway/middleware"
	"github.com/A-L-L-A-H/craft-gateway/model"
	relaycommon "github.com/A-L-L-A-H/craft-gateway/relay/common"
	"github.com/A-L-L-A-H/craft-gateway/relaykit/types"

	"github.com/gin-gonic/gin"
)

func Playground(c *gin.Context) {
	var craftGatewayError *types.CraftGatewayError

	defer func() {
		if craftGatewayError != nil {
			c.JSON(craftGatewayError.StatusCode, gin.H{
				"error": craftGatewayError.ToOpenAIError(common.UpstreamAddresses(c)...),
			})
		}
	}()

	useAccessToken := c.GetBool("use_access_token")
	if useAccessToken {
		craftGatewayError = types.NewError(errors.New(i18n.T(c, i18n.MsgRelayAccessTokenUnsupported)), types.ErrorCodeAccessDenied, types.ErrOptionWithSkipRetry())
		return
	}

	relayInfo, err := relaycommon.GenRelayInfo(c, types.RelayFormatOpenAI, nil, nil)
	if err != nil {
		craftGatewayError = types.NewError(err, types.ErrorCodeInvalidRequest, types.ErrOptionWithSkipRetry())
		return
	}

	userId := c.GetInt("id")

	// Write user context to ensure acceptUnsetRatio is available
	userCache, err := model.GetUserCache(userId)
	if err != nil {
		craftGatewayError = types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
		return
	}
	userCache.WriteContext(c)

	tempToken := &model.Token{
		UserId: userId,
		Name:   fmt.Sprintf("playground-%s", relayInfo.UsingGroup),
		Group:  relayInfo.UsingGroup,
	}
	_ = middleware.SetupContextForToken(c, tempToken)

	Relay(c, types.RelayFormatOpenAI)
}
