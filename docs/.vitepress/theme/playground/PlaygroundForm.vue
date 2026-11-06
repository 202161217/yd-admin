<script setup lang="ts">
import {
  // Button 无状态
  // Input
  inputDefault,
  inputBordered,
  inputFilled,
  inputUnderlined,
  inputClearable,
  inputPassword,
  inputWordLimit,
  // Textarea
  textareaValue,
  textareaAutosize,
  textareaLimit,
  // InputNumber
  inputNumberValue,
  inputNum1,
  inputNum2,
  inputNum3,
  // Select
  selectDefault,
  selectFilled,
  selectLabeled,
  selectOptions,
  selectSearch,
  selectMulti,
  selectGroup,
  selectGroupOptions,
  // AutoComplete
  autoCompleteValue,
  autoCompleteOptions,
  // TreeSelect
  treeSelectSingle,
  treeSelectMultiple,
  treeSelectSearch,
  treeData,
  // Cascader
  cascaderValue,
  cascaderMultiValue,
  cascaderOptions,
  // Switch
  switchXS,
  switchSM,
  switchMD,
  switchLG,
  switchActive,
  switchInactive,
  // Checkbox / CheckboxGroup
  checkbox1,
  checkbox2,
  checkbox3,
  checkboxGroupValue,
  checkboxGroupOptions,
  // Radio / RadioGroup
  radioValue,
  radioGroupValue,
  radioGroupOptions,
  // Slider
  sliderValue,
  // Rate
  rateValue,
  // ColorPicker
  colorPickerValue,
  colorPickerAlpha,
  colorPickerPreset,
  predefinedColors,
  // PinInput
  pinInputValue,
  // DatePicker / TimePicker
  datePickerValue,
  monthPickerValue,
  yearPickerValue,
  timePickerValue,
  // DateRangePicker
  dateRangeValue,
  // Calendar
  calendarValue,
  calendarEvents,
  handleCalendarEventClick,
  handleCalendarShowMore,
  // Upload
  handleUploadChange,
  uploadFiles,
  // Transfer
  transferValue,
  transferData,
  // Captcha
  handleCaptchaChange,
  // FilterCriteria
  filterValues,
  filterConfig,
  handleFilterQuery,
  handleFilterReset,
} from "./playground-data";
</script>

<template>
  <section class="yd-pg-form">
    <h3>Form 表单组件</h3>
    <p class="yd-pg-form__desc">
      Button / Input / Select / TreeSelect / ColorPicker / Switch / Checkbox / Radio / Rate / Slider
      / Cascader / DatePicker / Calendar / Upload / Transfer 等。
    </p>

    <div class="yd-pg-form__grid">
      <!-- Button + ButtonGroup -->
      <YdCard title="Button 按钮">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">变体 (Variant)</div>
          <div class="yd-pg-form__card-demo">
            <YdButton variant="default">Default</YdButton>
            <YdButton variant="primary">Primary</YdButton>
            <YdButton variant="success">Success</YdButton>
            <YdButton variant="warning">Warning</YdButton>
            <YdButton variant="error">Error</YdButton>
          </div>
          <div class="yd-pg-form__card-demo">
            <YdButton variant="default" plain>Default</YdButton>
            <YdButton variant="primary" plain>Primary</YdButton>
            <YdButton variant="success" plain>Success</YdButton>
            <YdButton variant="warning" plain>Warning</YdButton>
            <YdButton variant="error" plain>Error</YdButton>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">尺寸与样式</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdButton size="mini">XS</YdButton>
            <YdButton size="small">SM</YdButton>
            <YdButton size="medium">MD</YdButton>
            <YdButton size="large">LG</YdButton>
            <YdButton size="large">XL</YdButton>
          </div>
          <div class="yd-pg-form__card-demo">
            <YdButton round>Round</YdButton>
            <YdButton circle>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </YdButton>
            <YdButton disabled>Disabled</YdButton>
            <YdButton variant="primary" loading>Loading</YdButton>
          </div>
        </div>
      </YdCard>

      <!-- ButtonGroup -->
      <YdCard title="ButtonGroup 按钮组">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">水平分组</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdButtonGroup>
              <YdButton>左</YdButton>
              <YdButton>中</YdButton>
              <YdButton>右</YdButton>
            </YdButtonGroup>
          </div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdButtonGroup size="small">
              <YdButton variant="primary">保存</YdButton>
              <YdButton>取消</YdButton>
            </YdButtonGroup>
            <YdButtonGroup size="large">
              <YdButton variant="success">确认</YdButton>
              <YdButton variant="warning">跳过</YdButton>
            </YdButtonGroup>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">垂直分组</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdButtonGroup vertical>
              <YdButton>上</YdButton>
              <YdButton>中</YdButton>
              <YdButton>下</YdButton>
            </YdButtonGroup>
          </div>
        </div>
      </YdCard>

      <!-- Input -->
      <YdCard title="Input 输入框">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">变体 (Variant)</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Default</label>
              <YdInput v-model="inputDefault" placeholder="请输入内容" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Bordered</label>
              <YdInput v-model="inputBordered" variant="bordered" placeholder="请输入内容" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Filled</label>
              <YdInput v-model="inputFilled" variant="filled" placeholder="请输入内容" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Underlined</label>
              <YdInput v-model="inputUnderlined" variant="underlined" placeholder="请输入内容" />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">功能特性</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Clearable</label>
              <YdInput v-model="inputClearable" clearable placeholder="输入后可清除" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Disabled</label>
              <YdInput model-value="禁用状态" disabled />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Password</label>
              <YdInput
                v-model="inputPassword"
                type="password"
                variant="bordered"
                placeholder="密码输入"
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Word Limit</label>
              <YdInput
                v-model="inputWordLimit"
                variant="bordered"
                :maxlength="50"
                show-word-limit
                placeholder="限制50字"
              />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">尺寸 (Size)</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <YdInput size="mini" variant="bordered" placeholder="Extra Small" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <YdInput size="small" variant="bordered" placeholder="Small" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <YdInput size="medium" variant="bordered" placeholder="Medium" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <YdInput size="large" variant="bordered" placeholder="Large" />
            </div>
          </div>
        </div>
      </YdCard>

      <!-- Textarea + InputNumber -->
      <YdCard title="Textarea 文本域 & InputNumber 数字输入">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">Textarea 文本域</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Bordered</label>
              <YdTextarea
                v-model="textareaValue"
                variant="bordered"
                placeholder="请输入内容"
                :rows="3"
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Autosize</label>
              <YdTextarea
                v-model="textareaAutosize"
                variant="bordered"
                :autosize="{ minRows: 2, maxRows: 6 }"
                placeholder="自动调整高度"
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Word Limit</label>
              <YdTextarea
                v-model="textareaLimit"
                variant="bordered"
                :maxlength="200"
                show-word-limit
                placeholder="限制200字"
              />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">InputNumber 数字输入</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdInputNumber v-model="inputNum1" :min="0" :max="100" :step="5" />
            <YdInputNumber v-model="inputNum2" :step="0.1" :precision="1" />
            <YdInputNumber v-model="inputNum3" size="large" :step="10" />
          </div>
        </div>
      </YdCard>

      <!-- InputNumber 数字输入（独立） -->
      <YdCard title="InputNumber 数字输入">
        <div class="yd-pg-form__card-demo">
          <YdInputNumber v-model="inputNumberValue" :min="0" :max="100" />
        </div>
      </YdCard>

      <!-- Select -->
      <YdCard title="Select 选择器">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">变体与状态</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Bordered</label>
              <YdSelect v-model="selectDefault" variant="bordered" :options="selectOptions" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Filled</label>
              <YdSelect v-model="selectFilled" variant="filled" :options="selectOptions" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">With Label</label>
              <YdSelect
                v-model="selectLabeled"
                variant="bordered"
                label="选择城市"
                :options="selectOptions"
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">Error State</label>
              <YdSelect variant="bordered" error="此项为必填" :options="selectOptions" />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">增强选择器</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">搜索过滤</label>
              <YdSelect v-model="selectSearch" :options="selectOptions" filterable clearable />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">多选</label>
              <YdSelect
                v-model="selectMulti"
                :options="selectOptions"
                multiple
                filterable
                clearable
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">分组选项</label>
              <YdSelect v-model="selectGroup" :options="selectGroupOptions" filterable />
            </div>
          </div>
        </div>
      </YdCard>

      <!-- AutoComplete -->
      <YdCard title="AutoComplete 自动完成">
        <div class="yd-pg-form__card-demo">
          <YdAutoComplete
            v-model="autoCompleteValue"
            :options="autoCompleteOptions"
            placeholder="请输入关键词"
          />
        </div>
      </YdCard>

      <!-- TreeSelect -->
      <YdCard title="TreeSelect 树选择">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">基础树选择</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">单选</label>
              <YdTreeSelect
                v-model="treeSelectSingle"
                :treeData="treeData"
                placeholder="请选择部门"
                clearable
              />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">多选</label>
              <YdTreeSelect
                v-model="treeSelectMultiple"
                :treeData="treeData"
                multiple
                placeholder="请选择部门"
                clearable
              />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">可搜索</div>
          <YdTreeSelect
            v-model="treeSelectSearch"
            :treeData="treeData"
            multiple
            filterable
            placeholder="搜索部门..."
          />
        </div>
      </YdCard>

      <!-- Cascader + AutoComplete 组合 -->
      <YdCard title="Cascader 级联 & AutoComplete 自动完成">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">级联与自动完成</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">级联选择</label>
              <YdCascader v-model="cascaderValue" :options="cascaderOptions" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">自动完成</label>
              <YdAutoComplete v-model="autoCompleteValue" :options="autoCompleteOptions" />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">增强级联</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">搜索过滤</label>
              <YdCascader v-model="cascaderValue" :options="cascaderOptions" filterable />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">多选模式</label>
              <YdCascader
                v-model="cascaderMultiValue"
                :options="cascaderOptions"
                multiple
                filterable
              />
            </div>
          </div>
        </div>
      </YdCard>

      <!-- Switch -->
      <YdCard title="Switch 开关">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">尺寸 (Size)</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdSwitch v-model="switchXS" size="mini" />
            <YdSwitch v-model="switchSM" size="small" />
            <YdSwitch v-model="switchMD" size="medium" />
            <YdSwitch v-model="switchLG" size="large" />
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">状态</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdSwitch v-model="switchActive" />
            <YdSwitch v-model="switchInactive" />
            <YdSwitch model-value disabled />
            <YdSwitch disabled />
          </div>
        </div>
      </YdCard>

      <!-- Checkbox -->
      <YdCard title="Checkbox 复选框">
        <div class="yd-pg-form__card-demo">
          <YdCheckbox v-model="checkbox1">选项 A</YdCheckbox>
          <YdCheckbox v-model="checkbox2">选项 B</YdCheckbox>
          <YdCheckbox v-model="checkbox3">选项 C</YdCheckbox>
          <YdCheckbox disabled>禁用选项</YdCheckbox>
        </div>
      </YdCard>

      <!-- CheckboxGroup + RadioGroup -->
      <YdCard title="CheckboxGroup & RadioGroup">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">CheckboxGroup 复选框组</div>
          <YdCheckboxGroup v-model="checkboxGroupValue" :options="checkboxGroupOptions" />
          <div class="yd-pg-form__card-demo">
            <span>已选: {{ checkboxGroupValue.join(", ") }}</span>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">RadioGroup 单选框组</div>
          <YdRadioGroup v-model="radioGroupValue" :options="radioGroupOptions" />
          <div class="yd-pg-form__card-demo">
            <span>已选: {{ radioGroupValue }}</span>
          </div>
        </div>
      </YdCard>

      <!-- Radio -->
      <YdCard title="Radio 单选框">
        <div class="yd-pg-form__card-demo">
          <YdRadio v-model="radioValue" value="a">选项 A</YdRadio>
          <YdRadio v-model="radioValue" value="b">选项 B</YdRadio>
          <YdRadio v-model="radioValue" value="c">选项 C</YdRadio>
          <YdRadio disabled value="d">禁用选项</YdRadio>
        </div>
      </YdCard>

      <!-- RadioGroup (独立) -->
      <YdCard title="RadioGroup 单选框组">
        <YdRadioGroup v-model="radioGroupValue" :options="radioGroupOptions" />
      </YdCard>

      <!-- Slider -->
      <YdCard title="Slider 滑块">
        <YdSlider v-model="sliderValue" :min="0" :max="100" />
      </YdCard>

      <!-- Rate + Slider 组合 -->
      <YdCard title="Rate 评分 & Slider 滑块">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">Rate 评分</div>
          <div class="yd-pg-form__card-demo yd-pg-form__card-demo--align">
            <YdRate v-model="rateValue" />
            <YdRate v-model="rateValue" disabled />
            <YdRate v-model="rateValue" :count="10" />
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">Slider 滑块</div>
          <YdSlider v-model="sliderValue" :min="0" :max="100" :step="5" />
        </div>
      </YdCard>

      <!-- ColorPicker -->
      <YdCard title="ColorPicker 颜色选择器">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">基础颜色选择</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">基础</label>
              <YdColorPicker v-model="colorPickerValue" placeholder="选择颜色" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">带透明度</label>
              <YdColorPicker v-model="colorPickerAlpha" placeholder="选择颜色" show-alpha />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">预设色板</div>
          <YdColorPicker
            v-model="colorPickerPreset"
            placeholder="选择颜色"
            :preset-colors="predefinedColors"
            size="large"
          />
        </div>
      </YdCard>

      <!-- PinInput -->
      <YdCard title="PinInput PIN 输入">
        <div class="yd-pg-form__card-demo">
          <YdPinInput v-model="pinInputValue" :length="4" />
        </div>
      </YdCard>

      <!-- DatePicker + TimePicker 组合 -->
      <YdCard title="DatePicker 日期 & TimePicker 时间">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">日期与时间</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">日期选择</label>
              <YdDatePicker v-model="datePickerValue" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">时间选择</label>
              <YdTimePicker v-model="timePickerValue" />
            </div>
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">日期类型</div>
          <div class="yd-pg-form__card-grid">
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">日期选择</label>
              <YdDatePicker v-model="datePickerValue" type="date" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">月份选择</label>
              <YdDatePicker v-model="monthPickerValue" type="month" />
            </div>
            <div class="yd-pg-form__card-grid-item">
              <label class="yd-pg-form__demo-label">年份选择</label>
              <YdDatePicker v-model="yearPickerValue" type="year" />
            </div>
          </div>
        </div>
      </YdCard>

      <!-- DateRangePicker -->
      <YdCard title="DateRangePicker 日期范围">
        <div class="yd-pg-form__card-demo">
          <YdDateRangePicker v-model="dateRangeValue" />
        </div>
        <div class="yd-pg-form__card-demo">
          <span
            >已选择: {{ dateRangeValue[0] || "未选择" }} ~ {{ dateRangeValue[1] || "未选择" }}</span
          >
        </div>
      </YdCard>

      <!-- TimePicker (独立) -->
      <YdCard title="TimePicker 时间选择">
        <div class="yd-pg-form__card-demo">
          <YdTimePicker v-model="timePickerValue" />
        </div>
      </YdCard>

      <!-- Calendar -->
      <YdCard title="Calendar 日历">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">小日历 - 基础用法</div>
          <div style="width: 320px">
            <YdCalendar v-model="calendarValue" />
          </div>
          <p class="yd-pg-form__demo-info">选中日期: {{ calendarValue || "未选择" }}</p>
        </div>

        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">小日历 - 带事件标记</div>
          <div style="width: 320px">
            <YdCalendar v-model="calendarValue" :events="calendarEvents" />
          </div>
          <p class="yd-pg-form__demo-hint">日期下方的小圆点表示该日有事件</p>
        </div>

        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">大日历 - 基础用法</div>
          <YdCalendar v-model="calendarValue" full-page />
        </div>

        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">大日历 - 带待办事件</div>
          <YdCalendar
            v-model="calendarValue"
            full-page
            :events="calendarEvents"
            :max-events-per-day="3"
            @event-click="handleCalendarEventClick"
            @show-more="handleCalendarShowMore"
          />
        </div>

        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">大日历 - 自定义事件渲染</div>
          <YdCalendar
            v-model="calendarValue"
            full-page
            :events="calendarEvents"
            :max-events-per-day="2"
          >
            <template #event="{ event }">
              <div style="display: flex; align-items: center; gap: 4px; width: 100%">
                <span v-if="event.completed" style="color: #10b981; font-size: 12px">✓</span>
                <span
                  style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap"
                >
                  {{ event.title }}
                </span>
                <span v-if="event.startTime" style="font-size: 11px; opacity: 0.7">
                  {{ event.startTime }}
                </span>
              </div>
            </template>
          </YdCalendar>
        </div>
      </YdCard>

      <!-- Upload -->
      <YdCard title="Upload 上传">
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">基础上传</div>
          <div class="yd-pg-form__card-demo">
            <!-- ⚠️ 组件无 autoUpload prop：本组件恒走 beforeUpload → customRequest/mockUpload 路径 -->
            <YdUpload :mock-upload="true" @change="handleUploadChange" />
          </div>
        </div>
        <div class="yd-pg-form__card-block">
          <div class="yd-pg-form__card-sub">拖拽上传</div>
          <div class="yd-pg-form__card-demo">
            <YdUpload
              v-model:file-list="uploadFiles"
              :mock-upload="true"
              :multiple="true"
              :max-size="5"
              tip="支持拖拽上传，单个文件不超过 5MB"
            />
          </div>
        </div>
      </YdCard>

      <!-- Transfer -->
      <YdCard title="Transfer 穿梭框">
        <div class="yd-pg-form__card-demo">
          <YdTransfer v-model="transferValue" :data="transferData" />
        </div>
      </YdCard>

      <!-- Captcha -->
      <YdCard title="Captcha 验证码">
        <div class="yd-pg-form__card-demo">
          <YdCaptcha @change="handleCaptchaChange" />
        </div>
      </YdCard>

      <!-- FilterCriteria -->
      <YdCard title="FilterCriteria 筛选条件">
        <div class="yd-pg-form__card-demo">
          <YdFilterCriteria
            v-model="filterValues"
            :filters="filterConfig"
            @query="handleFilterQuery"
            @reset="handleFilterReset"
          />
        </div>
      </YdCard>
    </div>
  </section>
</template>

<style scoped>
.yd-pg-form {
  padding: 12px 0;
}
.yd-pg-form h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.yd-pg-form__desc {
  margin: 0 0 16px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}
.yd-pg-form__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 16px;
}
.yd-pg-form__card-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.yd-pg-form__card-block:last-child {
  margin-bottom: 0;
}
.yd-pg-form__card-sub {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.yd-pg-form__card-demo {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.yd-pg-form__card-demo--align {
  align-items: center;
}
.yd-pg-form__card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.yd-pg-form__card-grid-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.yd-pg-form__demo-label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.yd-pg-form__demo-info {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.yd-pg-form__demo-hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
</style>
