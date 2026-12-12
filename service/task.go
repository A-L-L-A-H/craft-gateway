package service

import (
	"strings"

	"github.com/A-L-L-A-H/craft-gateway/constant"
)

func CoverTaskActionToModelName(platform constant.TaskPlatform, action string) string {
	return strings.ToLower(string(platform)) + "_" + strings.ToLower(action)
}
