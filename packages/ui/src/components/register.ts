import { Registry } from '@pactor-app/core';
import type { ComponentRegistry } from '@pactor-app/runtime';

import { Accordion } from './components/Accordion/index.js';
import { ActionButton } from './components/ActionButton/index.js';
import { Affix } from './components/Affix/index.js';
import { Alert } from './components/Alert/index.js';
import { AlertDialog } from './components/AlertDialog/index.js';
import { Anchor } from './components/Anchor/index.js';
import { AspectRatio } from './components/AspectRatio/index.js';
import { Audio } from './components/Audio/index.js';
import { Avatar, AvatarGroup } from './components/Avatar/index.js';
import { BackTop } from './components/BackTop/index.js';
import { Badge } from './components/Badge/index.js';
import { Breadcrumb } from './components/Breadcrumb/index.js';
import { Button } from './components/Button/index.js';
import { ButtonGroup } from './components/ButtonGroup/index.js';
import { Calendar } from './components/Calendar/index.js';
import { Card } from './components/Card/index.js';
import { Carousel } from './components/Carousel/index.js';
import { Cascader } from './components/Cascader/index.js';
import { Checkbox } from './components/Checkbox/index.js';
import { ChipFilter } from './components/ChipFilter/index.js';
import { ChipNode } from './components/ChipNode/index.js';
import { ChipSelect } from './components/ChipSelect/index.js';
import { CodeBlock } from './components/CodeBlock/index.js';
import { Collapsible } from './components/Collapsible/index.js';
import { ColorPicker } from './components/ColorPicker/index.js';
import { Combobox } from './components/Combobox/index.js';
import { Command } from './components/Command/index.js';
import { ChatInput } from './components/ChatInput/index.js';
import { ConfirmMorph } from './components/ConfirmMorph/index.js';
import { Container } from './components/Container/index.js';
import { Content } from './components/Content/index.js';
import { ContextMenu } from './components/ContextMenu/index.js';
import { CopyButton } from './components/CopyButton/index.js';
import { DatePicker } from './components/DatePicker/index.js';
import { Descriptions } from './components/Descriptions/index.js';
import { Dialog } from './components/Dialog/index.js';
import { DiffViewer } from './components/DiffViewer/index.js';
import { DocumentPreview } from './components/DocumentPreview/index.js';
import { Drawer } from './components/Drawer/index.js';
import { DropdownMenu } from './components/DropdownMenu/index.js';
import { Empty } from './components/Empty/index.js';
import { ExpandingButtonGroup } from './components/ExpandingButtonGroup/index.js';
import { Field } from './components/Field/index.js';
import { FilePreview } from './components/FilePreview/index.js';
import { FilterSelect } from './components/FilterSelect/index.js';
import { Flex } from './components/Flex/index.js';
import { FloatingButtonGroup } from './components/FloatingButtonGroup/index.js';
import { Footer } from './components/Footer/index.js';
import { Gallery } from './components/Gallery/index.js';
import { Form } from './components/Form/index.js';
import { For } from './components/For/index.js';
import { Grid } from './components/Grid/index.js';
import { Row } from './components/Row/index.js';
import { Col } from './components/Col/index.js';
import { Header } from './components/Header/index.js';
import { HoverCard } from './components/HoverCard/index.js';
import { Icon } from './components/Icon/index.js';
import { I18nText } from './components/I18nText/index.js';
import { IconMorph } from './components/IconMorph/index.js';
import { Image } from './components/Image/index.js';
import { ImageViewer } from './components/ImageViewer/index.js';
import { Input } from './components/Input/index.js';
import { InputGroup } from './components/InputGroup/index.js';
import { InputOTP } from './components/InputOTP/index.js';
import { MultiSelect } from './components/MultiSelect/index.js';
import { SearchInput } from './components/SearchInput/index.js';
import { Item } from './components/Item/index.js';
import { JSONViewer } from './components/JSONViewer/index.js';
import { Kbd } from './components/Kbd/index.js';
import { Label } from './components/Label/index.js';
import { Layout } from './components/Layout/index.js';
import { Link } from './components/Link/index.js';
import { CardList } from './components/CardList/index.js';
import { List } from './components/List/index.js';
import { LoadingOverlay } from './components/LoadingOverlay/index.js';
import { Markdown } from './components/Markdown/index.js';
import { Mentions } from './components/Mentions/index.js';
import { Menu } from './components/Menu/index.js';
import { Menubar } from './components/Menubar/index.js';
import { Message } from './components/Message/index.js';
import { Navigation } from './components/Navigation/index.js';
import { NavigationMenu } from './components/NavigationMenu/index.js';
import { Notification } from './components/Notification/index.js';
import { NumberInput } from './components/NumberInput/index.js';
import { Page } from './components/Page/index.js';
import { PageHeader } from './components/PageHeader/index.js';
import { Panel } from './components/Panel/index.js';
import { Pagination } from './components/Pagination/index.js';
import { Popconfirm } from './components/Popconfirm/index.js';
import { Popover } from './components/Popover/index.js';
import { Progress } from './components/Progress/index.js';
import { QRCode } from './components/QRCode/index.js';
import { RadioGroup } from './components/RadioGroup/index.js';
import { Rate } from './components/Rate/index.js';
import { Resizable } from './components/Resizable/index.js';
import { Result } from './components/Result/index.js';
import { RichText } from './components/RichText/index.js';
import { ScrollArea } from './components/ScrollArea/index.js';
import { Segmented } from './components/Segmented/index.js';
import { Select } from './components/Select/index.js';
import { Separator } from './components/Separator/index.js';
import { Sheet } from './components/Sheet/index.js';
import { Sidebar } from './components/Sidebar/index.js';
import { Sider } from './components/Sider/index.js';
import { Skeleton } from './components/Skeleton/index.js';
import { SplitButton } from './components/SplitButton/index.js';
import { Slider } from './components/Slider/index.js';
import { Sonner } from './components/Sonner/index.js';
import { Space } from './components/Space/index.js';
import { Spinner } from './components/Spinner/index.js';
import { Statistic } from './components/Statistic/index.js';
import { Status } from './components/Status/index.js';
import { Steps } from './components/Steps/index.js';
import { Switch } from './components/Switch/index.js';
import { Table } from './components/Table/index.js';
import { Tabs } from './components/Tabs/index.js';
import { Tag } from './components/Tag/index.js';
import { Text } from './components/Text/index.js';
import { Textarea } from './components/Textarea/index.js';
import { TimePicker } from './components/TimePicker/index.js';
import { Timeline } from './components/Timeline/index.js';
import { Toggle } from './components/Toggle/index.js';
import { ToggleGroup } from './components/ToggleGroup/index.js';
import { Tooltip } from './components/Tooltip/index.js';
import { Tour } from './components/Tour/index.js';
import { Transfer } from './components/Transfer/index.js';
import { Tree } from './components/Tree/index.js';
import { TreeSelect } from './components/TreeSelect/index.js';
import { Typography } from './components/Typography/index.js';
import { Upload } from './components/Upload/index.js';
import { UserMenu } from './components/UserMenu/index.js';
import { Video } from './components/Video/index.js';
import { Watermark } from './components/Watermark/index.js';


/**
 * 内置组件表：DSL 类型名 → 组件适配器。
 * 类型名集合即 spec: builtin-components 的内置组件清单；
 * 容器组件（Tabs / Table）经 `useRenderer().renderChildren` 渲染 DSL 子树。
 */
export const builtinComponents = {
  Page,
  // 页面标准头部：标题 + 说明 + 右侧操作区（全站统一样式）
  PageHeader,
  Grid,
  Row,
  Col,
  // 循环渲染：行模板（原始 DSL children）由 For 逐项渲染并注入 { row, rowIndex } 作用域
  For: { component: For, withScope: true },
  Flex,
  Card,
  // header（左 title + 右 extra，底部分隔线）+ 内容区的区块容器
  Panel,
  Button,
  Alert,
  Statistic,
  Tabs,
  Table,
  Form,
  Input,
  NumberInput,
  Select,
  // 多选下拉：触发器内以标签展示已选项，可限制最多可选数量
  MultiSelect,
  // Layout 需要原始 DSL 子树做方向推导（含 Sider 判定），以 withScope 注册
  Layout: { component: Layout, withScope: true },
  Header,
  Sider,
  Content,
  Footer,
  Menu,
  Link,
  Text,
  // 展示类扩展组件
  Badge,
  Avatar,
  AvatarGroup,
  Skeleton,
  Separator,
  Kbd,
  Spinner,
  Empty,
  AspectRatio,
  Progress,
  // 表单类扩展组件
  Textarea,
  Checkbox,
  ChipFilter,
  ChipNode,
  // 维度筛选：点选后以可关闭 Chip 展示，x 删除
  ChipSelect,
  // 列表筛选：把空值选项映射为「全部」哨兵值，回调还原为空串
  FilterSelect,
  RadioGroup,
  Switch,
  Slider,
  Label,
  Field,
  ChatInput,
  // 导航类扩展组件
  Breadcrumb,
  Pagination,
  Menubar,
  NavigationMenu,
  DropdownMenu,
  ContextMenu,
  UserMenu,
  // 反馈与弹层类扩展组件
  Dialog,
  AlertDialog,
  Drawer,
  Sheet,
  Popover,
  Sonner,
  Accordion,
  Collapsible,
  Tooltip,
  HoverCard,
  // 复合类扩展组件（第三批）
  Calendar,
  DatePicker,
  InputOTP,
  Combobox,
  Carousel,
  Command,
  Resizable,
  ScrollArea,
  Toggle,
  ToggleGroup,
  ButtonGroup,
  InputGroup,
  // 搜索框：左输入框 + 右搜索按钮的一体化组合框
  SearchInput,
  Item,
  Typography,
  // 扩展按钮族（spec: extended-button-components DSL 层登记）
  ActionButton,
  SplitButton,
  FloatingButtonGroup,
  ExpandingButtonGroup,
  CopyButton,
  IconMorph,
  ConfirmMorph,
  // 页面级组合类扩展组件（第四批）
  Sidebar,
  // 通用导航系统（Expanded/Rail、tree/accordion/group、折叠与浮层）
  Navigation,
  // 图标（lucide 白名单）
  Icon,
  // 线协议文案（I18nObject / 纯字符串）只读渲染
  I18nText,
  // 业务刚需类扩展组件（第五批：数据录入 / 数据展示 / 反馈）
  Rate,
  TimePicker,
  ColorPicker,
  Upload,
  TreeSelect,
  Cascader,
  Transfer,
  Mentions,
  List,
  // List 的卡片形态：每项一张 Card，项间 gap 分隔（默认 12px）
  CardList,
  Tree,
  Descriptions,
  Timeline,
  Image,
  QRCode,
  Segmented,
  Message,
  Notification,
  Popconfirm,
  Result,
  LoadingOverlay,
  Watermark,
  Tour,
  // 基础补齐类扩展组件（第六批：通用 / 布局 / 导航）
  Tag,
  Status,
  Space,
  Container,
  Steps,
  Anchor,
  BackTop,
  Affix,
  // 媒体与内容类扩展组件（第七批）
  ImageViewer,
  Gallery,
  Video,
  Audio,
  FilePreview,
  DocumentPreview,
  RichText,
  Markdown,
  CodeBlock,
  DiffViewer,
  JSONViewer,
} as const;

/** 把全部 V1 内置组件按 DSL 类型名注册到给定 ComponentRegistry */
export function registerBuiltinComponents(registry: ComponentRegistry): void {
  for (const [type, component] of Object.entries(builtinComponents)) {
    registry.register(type, component);
  }
}

/** 创建并返回注册了全部 V1 内置组件的新 ComponentRegistry */
export function createComponentRegistry(): ComponentRegistry {
  const registry = new Registry<unknown>('ComponentRegistry');
  registerBuiltinComponents(registry);
  return registry;
}
