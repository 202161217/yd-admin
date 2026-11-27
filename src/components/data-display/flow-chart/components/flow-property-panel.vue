<template>
  <div
    class="yd-flow-chart__property-panel"
    role="complementary"
    :aria-label="t('flowChart.propertyPanel')"
  >
    <div class="yd-flow-chart__property-panel-header">
      <h4 class="yd-flow-chart__property-panel-title">
        {{ selectedNode ? t("flowChart.nodeProperties") : t("flowChart.connectionProperties") }}
      </h4>
      <button
        type="button"
        class="yd-flow-chart__property-panel-close"
        :title="t('flowChart.closePanelTitle')"
        @click="$emit('close')"
      >
        <YdIcon name="close" :size="14" />
      </button>
    </div>

    <!-- Node editing -->
    <div v-if="selectedNode" class="yd-flow-chart__property-panel-body">
      <!-- Label -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldLabel") }}</label>
        <input
          :value="selectedNode.label"
          class="yd-flow-chart__property-input"
          :placeholder="t('flowChart.nodeLabelPlaceholder')"
          @input="
            $emit('update:selectedNode', {
              ...selectedNode,
              label: ($event.target as HTMLInputElement).value,
            })
          "
        />
      </div>

      <!-- Description / Notes -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldDescription") }}</label>
        <textarea
          :value="selectedNode.description || ''"
          class="yd-flow-chart__property-textarea"
          :placeholder="t('flowChart.descriptionPlaceholder')"
          rows="3"
          @input="
            $emit('update:selectedNode', {
              ...selectedNode,
              description: ($event.target as HTMLTextAreaElement).value || undefined,
            })
          "
        />
      </div>

      <!-- Type -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldType") }}</label>
        <select
          :value="selectedNode.type || 'rect'"
          class="yd-flow-chart__property-select"
          @change="
            $emit('update:selectedNode', {
              ...selectedNode,
              type: ($event.target as HTMLSelectElement).value as NodeType,
            })
          "
        >
          <option value="rect">{{ t("flowChart.typeRectangle") }}</option>
          <option value="diamond">{{ t("flowChart.typeDiamond") }}</option>
          <option value="circle">{{ t("flowChart.typeCircle") }}</option>
          <option value="terminal">{{ t("flowChart.typeTerminal") }}</option>
          <option value="gateway">{{ t("flowChart.typeGateway") }}</option>
          <option value="ellipse">{{ t("flowChart.typeEllipse") }}</option>
          <option value="polygon">{{ t("flowChart.typePolygon") }}</option>
          <option value="image">{{ t("flowChart.typeImage") }}</option>
          <option value="html">HTML</option>
        </select>
      </div>

      <!-- Gateway type (only for gateway nodes) -->
      <div v-if="selectedNode.type === 'gateway'" class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldGatewayLogic") }}</label>
        <select
          :value="selectedNode.gatewayType || 'xor'"
          class="yd-flow-chart__property-select"
          @change="
            $emit('update:selectedNode', {
              ...selectedNode,
              gatewayType: ($event.target as HTMLSelectElement).value as GatewayType,
            })
          "
        >
          <option value="xor">{{ t("flowChart.gatewayXor") }}</option>
          <option value="and">{{ t("flowChart.gatewayAnd") }}</option>
          <option value="or">{{ t("flowChart.gatewayOr") }}</option>
        </select>
      </div>

      <!-- Fill Color -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldFillColor") }}</label>
        <div class="yd-flow-chart__property-color-row">
          <input
            type="color"
            :value="nodeFillColor"
            class="yd-flow-chart__property-color-input"
            @input="
              $emit('update:selectedNode', {
                ...selectedNode,
                color: ($event.target as HTMLInputElement).value,
              })
            "
          />
          <input
            :value="selectedNode.color || ''"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
            placeholder="#ffffff"
            @input="
              $emit('update:selectedNode', {
                ...selectedNode,
                color: ($event.target as HTMLInputElement).value || undefined,
              })
            "
          />
        </div>
      </div>

      <!-- Border Color -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldBorderColor") }}</label>
        <div class="yd-flow-chart__property-color-row">
          <input
            type="color"
            :value="nodeBorderColor"
            class="yd-flow-chart__property-color-input"
            @input="
              $emit('update:selectedNode', {
                ...selectedNode,
                borderColor: ($event.target as HTMLInputElement).value,
              })
            "
          />
          <input
            :value="selectedNode.borderColor || ''"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
            placeholder="#d9d9d9"
            @input="
              $emit('update:selectedNode', {
                ...selectedNode,
                borderColor: ($event.target as HTMLInputElement).value || undefined,
              })
            "
          />
        </div>
      </div>

      <!-- Width / Height (not for circle) -->
      <div v-if="selectedNode.type !== 'circle'" class="yd-flow-chart__property-field-row">
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldWidth") }}</label>
          <input
            type="number"
            :value="selectedNode.width || 120"
            :min="40"
            :max="500"
            class="yd-flow-chart__property-input"
            @input="commitSize('width', ($event.target as HTMLInputElement).value)"
          />
        </div>
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldHeight") }}</label>
          <input
            type="number"
            :value="selectedNode.height || 60"
            :min="30"
            :max="500"
            class="yd-flow-chart__property-input"
            @input="commitSize('height', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>

      <!-- Radius (only for circle) -->
      <div v-if="selectedNode.type === 'circle'" class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldRadius") }}</label>
        <input
          type="number"
          :value="selectedNode.radius || 30"
          :min="10"
          :max="200"
          class="yd-flow-chart__property-input"
          @input="commitSize('radius', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- Image URL (only for image) -->
      <div v-if="selectedNode.type === 'image'" class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldImageUrl") }}</label>
        <input
          :value="selectedNode.imageUrl || ''"
          class="yd-flow-chart__property-input"
          :placeholder="t('flowChart.fieldImageUrlPlaceholder')"
          @input="
            $emit('update:selectedNode', {
              ...selectedNode,
              imageUrl: ($event.target as HTMLInputElement).value || undefined,
            })
          "
        />
      </div>

      <!-- HTML Content (only for html) -->
      <div v-if="selectedNode.type === 'html'" class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldHtmlContent") }}</label>
        <textarea
          :value="selectedNode.htmlContent || ''"
          class="yd-flow-chart__property-textarea"
          rows="6"
          :placeholder="t('flowChart.htmlContentPlaceholder')"
          @input="
            $emit('update:selectedNode', {
              ...selectedNode,
              htmlContent: ($event.target as HTMLTextAreaElement).value || undefined,
            })
          "
        />
      </div>

      <!-- Rotation -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldRotation") }}</label>
        <div class="yd-flow-chart__property-rotation-row">
          <input
            type="range"
            :value="selectedNode.rotation || 0"
            min="0"
            max="360"
            step="1"
            class="yd-flow-chart__property-rotation-slider"
            @input="
              $emit('update:selectedNode', {
                ...selectedNode,
                rotation: Number(($event.target as HTMLInputElement).value),
              })
            "
          />
          <span class="yd-flow-chart__property-rotation-value">
            {{ selectedNode.rotation || 0 }}°
          </span>
        </div>
      </div>

      <!-- Position (read-only) -->
      <div class="yd-flow-chart__property-field-row">
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">X</label>
          <input
            type="number"
            :value="Math.round(selectedNode.x)"
            class="yd-flow-chart__property-input"
            readonly
          />
        </div>
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">Y</label>
          <input
            type="number"
            :value="Math.round(selectedNode.y)"
            class="yd-flow-chart__property-input"
            readonly
          />
        </div>
      </div>

      <!-- ID (read-only) -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">ID</label>
        <input
          :value="selectedNode.id"
          class="yd-flow-chart__property-input yd-flow-chart__property-input--readonly"
          readonly
        />
      </div>

      <!-- Approval config（R5 Phase 2：approver 节点） -->
      <template v-if="isApproverNode">
        <div class="yd-flow-chart__property-field">
          <label class="yd-flow-chart__property-label">{{ t("approvalFlow.approvalMode") }}</label>
          <select
            :value="selectedNode.approval?.approver?.mode || 'any'"
            class="yd-flow-chart__property-select"
            @change="
              updateApproval({
                approver: {
                  assignees: selectedNode.approval?.approver?.assignees ?? [],
                  ...selectedNode.approval?.approver,
                  mode: ($event.target as HTMLSelectElement).value as 'any' | 'all' | 'sequential',
                },
              })
            "
          >
            <option value="any">{{ t("approvalFlow.modeAny") }}</option>
            <option value="all">{{ t("approvalFlow.modeAll") }}</option>
            <option value="sequential">{{ t("approvalFlow.modeSequential") }}</option>
          </select>
        </div>

        <ApprovalAssigneeRules
          :model-value="selectedNode.approval?.approver?.assignees ?? []"
          :title="t('approvalFlow.approverRules')"
          :add-title="t('approvalFlow.addAssignee')"
          :options="approvalAssigneeOptions"
          @update:model-value="updateAssignees('approver', $event)"
        />

        <div class="yd-flow-chart__property-field">
          <label class="yd-flow-chart__property-label">{{ t("approvalFlow.rejectAction") }}</label>
          <select
            :value="selectedNode.approval?.approver?.rejectAction || ''"
            class="yd-flow-chart__property-select"
            @change="
              updateApproval({
                approver: {
                  assignees: selectedNode.approval?.approver?.assignees ?? [],
                  ...selectedNode.approval?.approver,
                  rejectAction: (($event.target as HTMLSelectElement).value || undefined) as
                    | 'toEnd'
                    | 'toStart'
                    | 'toPrev'
                    | undefined,
                },
              })
            "
          >
            <option value=""></option>
            <option value="toEnd">{{ t("approvalFlow.rejectToEnd") }}</option>
            <option value="toStart">{{ t("approvalFlow.rejectToStart") }}</option>
            <option value="toPrev">{{ t("approvalFlow.rejectToPrev") }}</option>
          </select>
        </div>

        <div class="yd-flow-chart__property-field">
          <label class="yd-flow-chart__property-label">{{ t("approvalFlow.timeoutHours") }}</label>
          <input
            type="number"
            :value="selectedNode.approval?.approver?.timeoutHours"
            min="1"
            class="yd-flow-chart__property-input"
            @input="
              updateApproval({
                approver: {
                  assignees: selectedNode.approval?.approver?.assignees ?? [],
                  ...selectedNode.approval?.approver,
                  timeoutHours: ($event.target as HTMLInputElement).value
                    ? Number(($event.target as HTMLInputElement).value)
                    : undefined,
                },
              })
            "
          />
        </div>
      </template>

      <!-- Approval config（R5 Phase 2：cc 节点） -->
      <ApprovalAssigneeRules
        v-if="isCcNode"
        :model-value="selectedNode.approval?.cc ?? []"
        :title="t('approvalFlow.ccRules')"
        :add-title="t('approvalFlow.addCc')"
        :options="approvalAssigneeOptions"
        @update:model-value="updateAssignees('cc', $event)"
      />

      <!-- Port Groups -->
      <div class="yd-flow-chart__property-field">
        <div class="yd-flow-chart__property-label-row">
          <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldPortGroups") }}</label>
          <button
            type="button"
            class="yd-flow-chart__property-add-btn"
            :title="t('flowChart.addPortGroup')"
            @click="addPortGroup"
          >
            +
          </button>
        </div>
        <div v-if="resolvedPortGroups.length > 0" class="yd-flow-chart__property-port-groups">
          <div
            v-for="(group, idx) in resolvedPortGroups"
            :key="group.id"
            class="yd-flow-chart__property-port-group"
          >
            <div class="yd-flow-chart__property-port-group-header">
              <input
                :value="group.id"
                class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
                :placeholder="t('flowChart.groupIdPlaceholder')"
                @input="updatePortGroup(idx, 'id', ($event.target as HTMLInputElement).value)"
              />
              <select
                :value="group.position"
                class="yd-flow-chart__property-select yd-flow-chart__property-select--small"
                @change="
                  updatePortGroup(idx, 'position', ($event.target as HTMLSelectElement).value)
                "
              >
                <option value="top">{{ t("flowChart.portTop") }}</option>
                <option value="right">{{ t("flowChart.portRight") }}</option>
                <option value="bottom">{{ t("flowChart.portBottom") }}</option>
                <option value="left">{{ t("flowChart.portLeft") }}</option>
              </select>
              <button
                type="button"
                class="yd-flow-chart__property-remove-btn"
                :title="t('flowChart.removeGroup')"
                @click="removePortGroup(idx)"
              >
                ×
              </button>
            </div>
            <div class="yd-flow-chart__property-port-group-detail">
              <label class="yd-flow-chart__property-label--small">
                {{ t("flowChart.portGroupCount") }}
              </label>
              <input
                type="number"
                :value="group.count ?? 2"
                min="1"
                max="10"
                class="yd-flow-chart__property-input yd-flow-chart__property-input--tiny"
                @input="
                  updatePortGroup(idx, 'count', Number(($event.target as HTMLInputElement).value))
                "
              />
              <label class="yd-flow-chart__property-label--small">
                {{ t("flowChart.portGroupShape") }}
              </label>
              <select
                :value="group.shape ?? 'circle'"
                class="yd-flow-chart__property-select yd-flow-chart__property-select--small"
                @change="updatePortGroup(idx, 'shape', ($event.target as HTMLSelectElement).value)"
              >
                <option value="circle">{{ t("flowChart.typeCircle") }}</option>
                <option value="rect">{{ t("flowChart.typeRectangle") }}</option>
                <option value="diamond">{{ t("flowChart.typeDiamond") }}</option>
              </select>
            </div>
          </div>
        </div>
        <div v-else class="yd-flow-chart__property-empty">
          {{ t("flowChart.noPortGroups") }}
        </div>
      </div>
    </div>

    <!-- Connection editing -->
    <div v-else-if="selectedConnection" class="yd-flow-chart__property-panel-body">
      <!-- Label -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldLabel") }}</label>
        <input
          :value="selectedConnection.label || ''"
          class="yd-flow-chart__property-input"
          :placeholder="t('flowChart.connectionLabelPlaceholder')"
          @input="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              label: ($event.target as HTMLInputElement).value || undefined,
            })
          "
        />
      </div>

      <!-- Color -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldColor") }}</label>
        <div class="yd-flow-chart__property-color-row">
          <input
            type="color"
            :value="connColor"
            class="yd-flow-chart__property-color-input"
            @input="
              $emit('update:selectedConnection', {
                ...selectedConnection,
                color: ($event.target as HTMLInputElement).value,
              })
            "
          />
          <input
            :value="selectedConnection.color || ''"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
            placeholder="#d9d9d9"
            @input="
              $emit('update:selectedConnection', {
                ...selectedConnection,
                color: ($event.target as HTMLInputElement).value || undefined,
              })
            "
          />
        </div>
      </div>

      <!-- Style -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldRoutingStyle") }}</label>
        <select
          :value="selectedConnection.style || 'bezier'"
          class="yd-flow-chart__property-select"
          @change="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              style: ($event.target as HTMLSelectElement).value as
                | 'bezier'
                | 'orthogonal'
                | 'straight'
                | 'manhattan',
            })
          "
        >
          <option value="bezier">{{ t("flowChart.styleBezier") }}</option>
          <option value="orthogonal">{{ t("flowChart.styleOrthogonal") }}</option>
          <option value="straight">{{ t("flowChart.styleStraight") }}</option>
          <option value="manhattan">{{ t("flowChart.styleManhattan") }}</option>
        </select>
      </div>

      <!-- Branch type -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldBranchType") }}</label>
        <select
          :value="selectedConnection.branchType || 'default'"
          class="yd-flow-chart__property-select"
          @change="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              branchType: ($event.target as HTMLSelectElement).value as
                | 'true'
                | 'false'
                | 'default',
            })
          "
        >
          <option value="default">{{ t("flowChart.branchDefault") }}</option>
          <option value="true">{{ t("flowChart.branchTrue") }}</option>
          <option value="false">{{ t("flowChart.branchFalse") }}</option>
        </select>
      </div>

      <!-- Condition expression (approval flow preset: evaluated by the app-side engine) -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">{{ t("approvalFlow.conditionExpr") }}</label>
        <!-- 结构化构建器：简单 field op value 形态；复杂表达式回退原始输入（清空可回到构建器） -->
        <div v-if="conditionStructured" class="yd-flow-chart__property-color-row">
          <input
            :value="conditionParts?.field"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
            :placeholder="t('approvalFlow.conditionField')"
            @input="
              updateCondition(($event.target as HTMLInputElement).value, undefined, undefined)
            "
          />
          <select
            :value="conditionParts?.operator"
            class="yd-flow-chart__property-select yd-flow-chart__property-select--small"
            @change="
              updateCondition(undefined, ($event.target as HTMLSelectElement).value, undefined)
            "
          >
            <option v-for="op in CONDITION_OPERATORS" :key="op" :value="op">{{ op }}</option>
          </select>
          <input
            :value="conditionParts?.value"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
            :placeholder="t('approvalFlow.conditionValue')"
            @input="
              updateCondition(undefined, undefined, ($event.target as HTMLInputElement).value)
            "
          />
        </div>
        <input
          v-else
          :value="selectedConnection.condition || ''"
          class="yd-flow-chart__property-input"
          :placeholder="t('approvalFlow.conditionPlaceholder')"
          @input="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              condition: ($event.target as HTMLInputElement).value || undefined,
            })
          "
        />
      </div>

      <!-- Dashed -->
      <div class="yd-flow-chart__property-field yd-flow-chart__property-field--toggle">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldDashed") }}</label>
        <button
          type="button"
          :class="[
            'yd-flow-chart__property-toggle',
            { 'yd-flow-chart__property-toggle--active': selectedConnection.dashed },
          ]"
          @click="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              dashed: !selectedConnection.dashed,
            })
          "
        >
          <span class="yd-flow-chart__property-toggle-thumb" />
        </button>
      </div>

      <!-- Animated -->
      <div class="yd-flow-chart__property-field yd-flow-chart__property-field--toggle">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldAnimated") }}</label>
        <button
          type="button"
          :class="[
            'yd-flow-chart__property-toggle',
            { 'yd-flow-chart__property-toggle--active': selectedConnection.animated },
          ]"
          @click="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              animated: !selectedConnection.animated,
            })
          "
        >
          <span class="yd-flow-chart__property-toggle-thumb" />
        </button>
      </div>

      <!-- Jumpover -->
      <div class="yd-flow-chart__property-field yd-flow-chart__property-field--toggle">
        <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldJumpover") }}</label>
        <button
          type="button"
          :class="[
            'yd-flow-chart__property-toggle',
            { 'yd-flow-chart__property-toggle--active': !!selectedConnection.jumpover },
          ]"
          @click="
            $emit('update:selectedConnection', {
              ...selectedConnection,
              jumpover: selectedConnection.jumpover ? undefined : 'smooth',
            })
          "
        >
          <span class="yd-flow-chart__property-toggle-thumb" />
        </button>
      </div>

      <!-- ID (read-only) -->
      <div class="yd-flow-chart__property-field">
        <label class="yd-flow-chart__property-label">ID</label>
        <input
          :value="selectedConnection.id"
          class="yd-flow-chart__property-input yd-flow-chart__property-input--readonly"
          readonly
        />
      </div>

      <!-- From / To (read-only) -->
      <div class="yd-flow-chart__property-field-row">
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldFrom") }}</label>
          <input
            :value="selectedConnection.from"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--readonly"
            readonly
          />
        </div>
        <div class="yd-flow-chart__property-field yd-flow-chart__property-field--half">
          <label class="yd-flow-chart__property-label">{{ t("flowChart.fieldTo") }}</label>
          <input
            :value="selectedConnection.to"
            class="yd-flow-chart__property-input yd-flow-chart__property-input--readonly"
            readonly
          />
        </div>
      </div>
    </div>

    <!-- Empty state (nothing selected) -->
    <div v-else class="yd-flow-chart__property-panel-empty">
      <YdIcon name="mouse-pointer" :size="32" class="yd-flow-chart__property-panel-empty-icon" />
      <p>{{ t("flowChart.emptyPanelHint") }}</p>
    </div>

    <!-- Validation Results -->
    <div v-if="validationIssues.length > 0" class="yd-flow-chart__property-validation">
      <div class="yd-flow-chart__property-section-title">
        {{ t("flowChart.validationTitle", { count: validationIssues.length }) }}
      </div>
      <div class="yd-flow-chart__property-validation-list">
        <div
          v-for="(issue, idx) in validationIssues"
          :key="idx"
          :class="[
            'yd-flow-chart__property-validation-item',
            `yd-flow-chart__property-validation-item--${issue.severity}`,
          ]"
        >
          <span class="yd-flow-chart__property-validation-icon">
            {{ issue.severity === "error" ? "!" : issue.severity === "warning" ? "?" : "i" }}
          </span>
          <span class="yd-flow-chart__property-validation-message">{{ issue.message }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./flow-property-panel.css";
import { computed, ref, watch } from "vue";
import type {
  FlowNode,
  FlowConnection,
  NodeType,
  GatewayType,
  PortGroup,
  ApprovalNodeConfig,
  ApprovalAssigneeOptions,
  ApproverAssignee,
} from "../types";
import YdIcon from "../../../base/icon/icon.vue";
import ApprovalAssigneeRules from "./approval-assignee-rules.vue";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineOptions({ name: "YdFlowPropertyPanel" });

const { t } = useI18nSafe();

interface Props {
  selectedNode: FlowNode | null;
  selectedConnection: FlowConnection | null;
  /** Validation issues to display */
  validationIssues?: Array<{
    ruleId: string;
    severity: "error" | "warning" | "info";
    message: string;
    target: "node" | "connection" | "graph";
    targetId?: string;
  }>;
  /** 审批人/抄送人选项源（开放协议）：传入对应类型清单时规则值升级为下拉，缺省维持自由输入 */
  approvalAssigneeOptions?: ApprovalAssigneeOptions;
}

const props = withDefaults(defineProps<Props>(), {
  validationIssues: () => [],
  approvalAssigneeOptions: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const validationIssues = computed<
  Array<{
    ruleId: string;
    severity: "error" | "warning" | "info";
    message: string;
    target: "node" | "connection" | "graph";
    targetId?: string;
  }>
>(() => {
  const list = Array.isArray(props.validationIssues) ? props.validationIssues : [];
  return list.some((issue) => !issue) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  close: [];
  "update:selectedNode": [node: FlowNode];
  "update:selectedConnection": [connection: FlowConnection];
}>();

/**
 * 尺寸输入归一：`<input type="number">` 被清空时 `Number("")` 是 **0**，
 * 直接 emit 会把 `width: 0` / `height: 0` / `radius: 0` 写进消费者数据。
 * 渲染层（`flow-node.vue` 的 `nodeW` / `nodeH` / `nodeR`）对这种值回落默认尺寸，
 * 于是画布上节点看起来正常、属性面板因 `:value="selectedNode.width || 120"`
 * 也显示回 120，**唯独数据里留着 0** —— 再次打开面板、导出 JSON、
 * 或任何按 `node.width` 计算布局的下游全部拿到 0。
 *
 * 口径与渲染层一致：必须是有限正数，否则保持节点原值不 emit（输入框随后被
 * `:value` 拉回真实值），绝不把非法值静默落盘。`min` / `max` 上界交给
 * `input` 元素的 `min` / `max` 约束，超界仍按用户意愿写入。
 */
function commitSize(field: "width" | "height" | "radius", raw: string): void {
  if (!props.selectedNode) return;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return;
  emit("update:selectedNode", { ...props.selectedNode, [field]: value });
}

/** Resolve hex color from node default or fallback */
const nodeFillColor = computed(() => {
  const c = props.selectedNode?.color;
  if (c && c.startsWith("#")) return c;
  return "#ffffff";
});

const nodeBorderColor = computed(() => {
  const c = props.selectedNode?.borderColor;
  if (c && c.startsWith("#")) return c;
  return "#d9d9d9";
});

const connColor = computed(() => {
  const c = props.selectedConnection?.color;
  if (c && c.startsWith("#")) return c;
  return "#d9d9d9";
});

// ---- Approval Config Management（R5 Phase 2：通用编辑协议，值语义由应用侧引擎解释）----

const isApproverNode = computed(() => props.selectedNode?.type === "approver");
const isCcNode = computed(() => props.selectedNode?.type === "cc");

/** 不可变更新 node.approval 指定切片 */
function updateApproval(patch: Partial<ApprovalNodeConfig>) {
  if (!props.selectedNode) return;
  emit("update:selectedNode", {
    ...props.selectedNode,
    approval: { ...props.selectedNode.approval, ...patch },
  });
}

function updateAssignees(kind: "approver" | "cc", assignees: ApproverAssignee[]) {
  if (kind === "approver") {
    updateApproval({ approver: { ...props.selectedNode?.approval?.approver, assignees } });
  } else {
    updateApproval({ cc: assignees });
  }
}

// ---- Condition expression builder（R5 Phase 2：简单 field op value 三段式，复杂表达式回退原始输入）----

const CONDITION_OPERATORS = [">", ">=", "<", "<=", "==", "!=", "contains"] as const;

interface ConditionParts {
  field: string;
  operator: string;
  value: string;
}

/**
 * 三段录入的本地草稿。输入框不能直接绑解析结果：condition 要字段与值齐备才产出，
 * 受控回填下先输字段会被 emit 出去的 undefined 冲掉，导致永远拼不出表达式。
 */
const conditionDraft = ref<ConditionParts | null>(null);
watch(
  () => props.selectedConnection?.id,
  () => {
    conditionDraft.value = null;
  },
);

/** 当前三段：草稿优先，否则解析 condition；不匹配简单形态返回 null（回退原始输入） */
const conditionParts = computed<ConditionParts | null>(() => {
  if (conditionDraft.value) return conditionDraft.value;
  const raw = props.selectedConnection?.condition?.trim();
  if (!raw) return { field: "", operator: ">", value: "" };
  const m = raw.match(/^([\w.]+)\s*(>=|<=|==|!=|>|<|contains)\s*(.+)$/);
  if (!m) return null;
  // 值段含逻辑运算符（&&/||）或引号包裹失败结构 → 视为复杂表达式，回退原始输入
  if (/[&|]/.test(m[3]!)) return null;
  return { field: m[1]!, operator: m[2]!, value: m[3]!.trim() };
});

const conditionStructured = computed(() => conditionParts.value !== null);

/** 三段式组合写回 condition 字符串（字段与值齐备才产出，否则置空回到占位态） */
function updateCondition(field?: string, operator?: string, value?: string) {
  if (!props.selectedConnection) return;
  const cur = conditionParts.value ?? { field: "", operator: ">", value: "" };
  const next: ConditionParts = {
    ...cur,
    ...(field !== undefined ? { field } : {}),
    ...(operator !== undefined ? { operator } : {}),
    ...(value !== undefined ? { value } : {}),
  };
  conditionDraft.value = next;
  const condition =
    next.field.trim() && next.value.trim()
      ? `${next.field.trim()} ${next.operator} ${next.value.trim()}`
      : undefined;
  emit("update:selectedConnection", { ...props.selectedConnection, condition });
}

// ---- Port Group Management ----

/** Resolved port groups from selected node */
const resolvedPortGroups = computed<PortGroup[]>(() => props.selectedNode?.portGroups ?? []);

/** Add a new port group to the selected node */
function addPortGroup() {
  if (!props.selectedNode) return;
  const existing = props.selectedNode.portGroups ?? [];
  const newGroup: PortGroup = {
    id: `group${existing.length + 1}`,
    position: "right",
    count: 2,
    shape: "circle",
  };
  emit("update:selectedNode", {
    ...props.selectedNode,
    portGroups: [...existing, newGroup],
  });
}

/** Update a port group property */
function updatePortGroup(index: number, key: keyof PortGroup, value: unknown) {
  if (!props.selectedNode) return;
  const groups = [...(props.selectedNode.portGroups ?? [])];
  groups[index] = { ...groups[index], [key]: value } as PortGroup;
  emit("update:selectedNode", {
    ...props.selectedNode,
    portGroups: groups,
  });
}

/** Remove a port group */
function removePortGroup(index: number) {
  if (!props.selectedNode) return;
  const groups = [...(props.selectedNode.portGroups ?? [])];
  groups.splice(index, 1);
  emit("update:selectedNode", {
    ...props.selectedNode,
    portGroups: groups.length > 0 ? groups : undefined,
  });
}
</script>
