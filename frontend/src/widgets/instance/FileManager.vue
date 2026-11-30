<script setup lang="ts">
import { useDownloadFileDialog } from "@/components/fc";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useFileManager } from "@/hooks/useFileManager";
import { useRightClickMenu } from "@/hooks/useRightClickMenu";
import { useScreen } from "@/hooks/useScreen";
import { getCurrentLang, t } from "@/lang/i18n";
import uploadService from "@/services/uploadService";
import { arrayFilter } from "@/tools/array";
import { filterFileName, getFileExtName, getFileIcon, isCompressFile } from "@/tools/fileManager";
import { convertFileSize } from "@/tools/fileSize";
import type { LayoutCard } from "@/types";
import type { AntColumnsType } from "@/types/ant";
import type { DataType } from "@/types/fileManager";
import {
  CaretRightOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FileOutlined,
  FileZipOutlined,
  FolderOutlined,
  FormOutlined,
  KeyOutlined,
  PauseOutlined,
  PlusOutlined,
  ScissorOutlined,
  SearchOutlined,
  UploadOutlined
} from "@ant-design/icons-vue";
import { Modal, type ItemType, type UploadChangeParam, type UploadProps } from "ant-design-vue";
import dayjs from "dayjs";
import { computed, h, nextTick, onMounted, onUnmounted, ref, type CSSProperties } from "vue";
import FileEditor from "./dialogs/FileEditor.vue";

const props = defineProps<{
  card: LayoutCard;
}>();

const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");

const { isPhone } = useScreen();

const {
  dialog,
  spinning,
  fileStatus,
  permission,
  selectedRowKeys,
  operationForm,
  dataSource,
  breadcrumbs,
  currentPath,
  clipboard,
  currentDisk,
  isMultiple,
  activeTab,
  currentTabs,
  onEditTabs,
  handleChangeTab,
  selectChanged,
  getFileList,
  touchFile,
  reloadList,
  setClipBoard,
  paste,
  resetName,
  deleteFile,
  zipFile,
  unzipFile,
  downloadFile,
  downloadFromUrl,
  stopDownloadFileFromUrl,
  handleChangeDir,
  handleSearchChange,
  handleFolderUpload,
  selectedFiles,
  rowClickTable,
  handleTableChange,
  getFileStatus,
  changePermission,
  toDisk,
  oneSelected,
  isImage,
  showImage
} = useFileManager(instanceId, daemonId);

const { openRightClickMenu } = useRightClickMenu();

const isShowDiskList = computed(
  () =>
    fileStatus.value?.disks?.length &&
    fileStatus.value?.platform === "win32" &&
    fileStatus.value?.isGlobalInstance
);

const columns = computed(() => {
  return arrayFilter<AntColumnsType>([
    {
      align: "left",
      title: t("TXT_CODE_94c193de"),
      dataIndex: "name",
      key: "name",
      minWidth: 200
    },
    {
      align: "center",
      title: t("TXT_CODE_67d68dd1"),
      dataIndex: "type",
      key: "type",
      customRender: (e: { text: number; record: { name: string } }) => {
        return e.text == 1 ? filterFileName(e.record.name) : t("TXT_CODE_e5f949c");
      },
      condition: () => !isPhone.value,
      minWidth: 200
    },
    {
      align: "center",
      title: t("TXT_CODE_94bb113a"),
      dataIndex: "size",
      key: "size",
      customRender: (e: { text: number }) =>
        e.text == 0 ? "--" : convertFileSize(e.text.toString()),
      minWidth: 200,
      condition: () => !isPhone.value
    },
    {
      align: "center",
      title: t("TXT_CODE_d3b29478"),
      dataIndex: "time",
      key: "time",
      customRender: (e: { text: string }) => {
        return dayjs(e.text).format("YYYY-MM-DD HH:mm:ss");
      },
      minWidth: 200,
      condition: () => !isPhone.value
    },
    {
      align: "center",
      title: t("TXT_CODE_511aea70"),
      dataIndex: "mode",
      key: "mode",
      minWidth: 200,
      condition: () => !isPhone.value && fileStatus.value?.platform !== "win32"
    },
    {
      align: isPhone.value ? "center" : "right",
      title: t("TXT_CODE_fe731dfc"),
      dataIndex: "action",
      key: "action",
      minWidth: 200,
      condition: () => !isMultiple.value
    }
  ]);
});

const uploadProgress = computed(() => {
  if (uploadService.uiData.value.current) {
    return (uploadService.uiData.value.current[0] * 100) / uploadService.uiData.value.current[1];
  }
  return 0;
});
const uploadData = uploadService.uiData;
const uploadInstanceTag = computed(() => {
  if (
    !uploadData.value.instanceInfo ||
    uploadData.value.instanceInfo.instanceId != instanceId ||
    uploadData.value.instanceInfo.daemonId != daemonId
  ) {
    return `(${t("TXT_CODE_59c0c994")})`;
  }
  return "";
});

const downloadProgress = (dTask: any) => {
  return dTask.total > 0 ? Number(((dTask.current / dTask.total) * 100).toFixed(2)) : 0;
};

let task: NodeJS.Timer | undefined;
task = setInterval(async () => {
  await getFileStatus();
}, 3000);

const FileEditorDialog = ref<InstanceType<typeof FileEditor>>();

const isEditingPath = ref(false);
const pathInputRef = ref();
const tempPath = ref("");

const enterEditPath = () => {
  tempPath.value = currentPath.value;
  isEditingPath.value = true;
  nextTick(() => {
    pathInputRef.value?.focus();
  });
};

const submitPathEdit = async () => {
  if (!isEditingPath.value) return;

  let targetPath = tempPath.value.trim().replace(/\\/g, "/");
  targetPath = targetPath.endsWith("/") ? targetPath : targetPath + "/";

  if (targetPath === currentPath.value || !tempPath.value.trim()) {
    isEditingPath.value = false;
    return;
  }

  isEditingPath.value = false;
  await handleChangeDir(targetPath);
};

const opacity = ref(false);
const handleDragover = (e: DragEvent) => {
  e.preventDefault();
  opacity.value = true;
};

const handleDragleave = (e: DragEvent) => {
  e.preventDefault();
  opacity.value = false;
};

const processUploadItems = (files: File[], folders: FileSystemEntry[]) => {
  if (files.length === 0 && folders.length === 0) return;

  let name = "";
  for (const folder of folders) {
    name += `[${t("TXT_CODE_e5f949c")}] ${folder.name}, `;
  }
  for (const file of files) {
    name += `${file.name}, `;
  }

  name = name.slice(0, -2); // trailing comma
  if (name.length > 40) name = name.slice(0, 37) + "..."; // cut if too long

  if (files.length + folders.length > 1) name += ` (${files.length + folders.length})`;

  Modal.confirm({
    title: t("TXT_CODE_52bc24ec"),
    icon: h(ExclamationCircleOutlined),
    content: `${t("TXT_CODE_52bc24ec")} ${name} ?`,
    onOk() {
      if (files.length > 0) {
        selectedFiles(files);
      }
      for (const folder of folders) {
        handleFolderUpload(folder);
      }
    }
  });
};

const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  opacity.value = false;

  const items = e.dataTransfer?.items;
  if (!items) return;

  const files: File[] = [];
  const folders: FileSystemEntry[] = [];

  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry();
    if (!entry) continue;

    if (entry.isDirectory) {
      folders.push(entry);
    } else {
      const file = items[i].getAsFile();
      if (file) {
        files.push(file);
      }
    }
  }

  processUploadItems(files, folders);
};

const folderInputRef = ref<HTMLInputElement>();

const triggerUploadFolder = () => {
  folderInputRef.value?.click();
};

const onFolderInputChange = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const files = Array.from(target.files || []);
  if (files.length === 0) return;

  const rootName = files[0].webkitRelativePath.split("/")[0];

  const scanItems = files.map((f) => ({
    path: f.webkitRelativePath,
    file: f,
    isDir: false
  }));

  handleFolderUpload(scanItems, rootName);

  target.value = "";
};

const fileList = ref<UploadProps["fileList"]>([]);
const onFileSelect = (info: UploadChangeParam) => {
  if (!info.fileList) return;
  if (info.fileList[info.fileList.length - 1].uid != info.file.uid) return;
  if (!fileList.value) return;
  const files = [...fileList.value].map((v) => v.originFileObj as File);
  fileList.value = [];
  selectedFiles(files);
};

const editFile = (fileName: string) => {
  const path = currentPath.value + fileName;
  FileEditorDialog.value?.openDialog(path, fileName);
};

const handleClickFile = async (file: DataType) => {
  if (file.type === 0) return rowClickTable(file.name, file.type);
  const fileExtName = getFileExtName(file.name);
  if (isImage(fileExtName)) return showImage(file);
  return editFile(file.name);
};

const menuList = (record: DataType) =>
  arrayFilter<ItemType & { style?: CSSProperties }>([
    {
      label: t("TXT_CODE_b147fabc"),
      key: "new",
      icon: h(PlusOutlined),
      children: [
        {
          label: t("TXT_CODE_cfc657db"),
          key: "newFolder",
          icon: h(FolderOutlined),
          onClick: () => touchFile(true)
        },
        {
          label: t("TXT_CODE_1e0b63b6"),
          key: "newFile",
          icon: h(FileOutlined),
          onClick: () => touchFile()
        }
      ],
      condition: () => !isMultiple.value
    },
    {
      label: t("TXT_CODE_a64f3007"),
      key: "unzip",
      icon: h(FileZipOutlined),
      onClick: () => unzipFile(record.name),
      condition: () => record.type === 1 && isCompressFile(record.name)
    },
    {
      label: t("TXT_CODE_ad207008"),
      key: "edit",
      icon: h(EditOutlined),
      onClick: () => editFile(record.name),
      condition: () => !isMultiple.value && record.type === 1
    },
    {
      label: t("TXT_CODE_65b21404"),
      key: "download",
      icon: h(DownloadOutlined),
      onClick: () => downloadFile(record.name),
      condition: () => !isMultiple.value && record.type === 1
    },
    {
      label: t("TXT_CODE_46c4169b"),
      key: "cut",
      icon: h(ScissorOutlined),
      onClick: () => setClipBoard("move")
    },
    {
      label: t("TXT_CODE_13ae6a93"),
      key: "copy",
      icon: h(CopyOutlined),
      onClick: () => setClipBoard("copy")
    },
    {
      label: t("TXT_CODE_c83551f5"),
      key: "rename",
      icon: h(FormOutlined),
      onClick: () => resetName(record.name),
      condition: () => !isMultiple.value
    },
    {
      label: t("TXT_CODE_16853efe"),
      key: "changePermission",
      icon: h(KeyOutlined),
      onClick: () => changePermission(record.name, record.mode),
      condition: () => fileStatus.value?.platform !== "win32"
    },
    {
      label: t("TXT_CODE_88122886"),
      key: "zip",
      icon: h(FileZipOutlined),
      onClick: () => zipFile()
    },
    {
      label: t("TXT_CODE_ecbd7449"),
      key: "delete",
      icon: h(DeleteOutlined),
      style: {
        color: "var(--color-danger)"
      },
      onClick: () => deleteFile(record.name)
    }
  ]);

const handleRightClickRow = (e: MouseEvent, record: DataType) => {
  e.preventDefault();
  e.stopPropagation();
  oneSelected(record.name, record);
  openRightClickMenu(e.clientX, e.clientY, menuList(record));
  return false;
};

const downloadFromURLFile = async () => {
  const data = await useDownloadFileDialog();
  if (!data) return;
  await downloadFromUrl(data);
};

onMounted(async () => {
  await getFileStatus();
  dialog.value.loading = true;

  if (currentTabs.value.length) {
    const thisTab = currentTabs.value[0];
    activeTab.value = thisTab.key;
    await getFileList(false, thisTab.path);
  } else {
    await getFileList(false);
  }

  dialog.value.loading = false;
});

onUnmounted(() => {
  if (task) clearInterval(task);
  task = undefined;
});
</script>

<template>
  <div class="ag-file-page">
    <section class="ag-page-hero">
      <div class="ag-page-hero-lead">
        <div class="ag-title-row">
          <h1 class="ag-page-title">{{ card.title }}</h1>
          <span v-if="selectedRowKeys.length" class="ag-count-pill">
            {{ `${t("TXT_CODE_7b2c5414")} ${String(selectedRowKeys.length)} ${t("TXT_CODE_5cd3b4bd")}` }}
          </span>
        </div>
      </div>

      <div class="ag-page-actions">
        <a-button @click="() => downloadFromURLFile()">
          <download-outlined />
          {{ t("TXT_CODE_5b364aef") }}
        </a-button>

        <a-dropdown>
          <template #overlay>
            <a-menu>
              <a-menu-item key="uploadFile">
                <a-upload
                  v-model:file-list="fileList"
                  :before-upload="() => false"
                  multiple
                  :on-change="onFileSelect"
                  :show-upload-list="false"
                >
                  <span>
                    <upload-outlined />
                    <span style="margin-left: 8px">{{ t("TXT_CODE_e00c858c") }}</span>
                  </span>
                </a-upload>
              </a-menu-item>
              <a-menu-item key="uploadFolder" @click="triggerUploadFolder">
                <span>
                  <folder-outlined />
                  <span style="margin-left: 8px">{{ t("TXT_CODE_upload_folder") }}</span>
                </span>
              </a-menu-item>
            </a-menu>
          </template>
          <a-button>
            <upload-outlined />
            {{ t("TXT_CODE_e00c858c") }}
          </a-button>
        </a-dropdown>

        <input
          ref="folderInputRef"
          type="file"
          style="display: none"
          webkitdirectory
          directory
          @change="onFolderInputChange"
        />

        <a-button
          v-if="clipboard?.value && clipboard.value.length > 0"
          danger
          @click="paste()"
        >
          {{ t("TXT_CODE_f0260e51") }}
        </a-button>
        <a-button v-else @click="reloadList()">
          {{ t("TXT_CODE_a53573af") }}
        </a-button>

        <a-dropdown v-if="isMultiple">
          <template #overlay>
            <a-menu
              mode="vertical"
              :items="
                menuList({
                  name: '',
                  type: 0,
                  size: 0,
                  time: '',
                  mode: 0
                })
              "
            />
          </template>
          <a-button type="primary">
            {{ t("TXT_CODE_5cb656b9") }}
            <DownOutlined />
          </a-button>
        </a-dropdown>

        <a-dropdown v-else>
          <template #overlay>
            <a-menu>
              <a-menu-item key="newFile" @click="touchFile()">
                {{ t("TXT_CODE_1e0b63b6") }}
              </a-menu-item>
              <a-menu-item key="newFolder" @click="touchFile(true)">
                {{ t("TXT_CODE_cfc657db") }}
              </a-menu-item>
            </a-menu>
          </template>
          <a-button type="primary">
            {{ t("TXT_CODE_b147fabc") }}
            <DownOutlined />
          </a-button>
        </a-dropdown>
      </div>
    </section>

    <!-- Single-row Path & Search Toolbar -->
    <section class="ag-file-toolbar">
      <div class="ag-path-cluster">
        <a-select
          v-if="isShowDiskList"
          v-model:value="currentDisk"
          class="ag-disk-select"
          @change="toDisk(currentDisk)"
        >
          <a-select-option value="/">{{ t("TXT_CODE_28124988") }}</a-select-option>
          <a-select-option v-for="disk in fileStatus?.disks" :key="disk" :value="disk">
            {{ disk }}
          </a-select-option>
        </a-select>

        <div v-if="!isEditingPath" class="ag-path-capsule" @click="enterEditPath">
          <template v-for="(item, idx) in breadcrumbs" :key="item.path">
            <button
              type="button"
              class="ag-path-seg"
              @click.stop="handleChangeDir(item.path)"
            >
              {{ item.name }}
            </button>
            <span v-if="idx < breadcrumbs.length - 1" class="ag-path-sep">/</span>
          </template>
        </div>
        <a-input
          v-else
          ref="pathInputRef"
          v-model:value="tempPath"
          class="ag-path-input"
          @blur="submitPathEdit"
          @keyup.enter="submitPathEdit"
        />
      </div>

      <div class="ag-search-capsule">
        <search-outlined class="ag-search-icon" />
        <input
          v-model.trim="operationForm.name"
          type="text"
          :placeholder="t('TXT_CODE_7cad42a5')"
          @input="handleSearchChange()"
        />
      </div>
    </section>

    <!-- Main Frosted Glass File Workspace -->
    <section
      class="ag-file-surface"
      :class="{ 'is-dragover': opacity }"
      @dragover="handleDragover"
      @dragleave="handleDragleave"
      @drop="handleDrop"
    >
      <div v-if="uploadData.current" class="ag-transfer-box">
        <div class="ag-transfer-head">
          <span class="ag-transfer-name">
            {{ `${uploadData.currentFile} ${uploadInstanceTag}`.trim() }}
            <small>({{ uploadData.files[0] }}/{{ uploadData.files[1] }})</small>
          </span>
          <div class="ag-transfer-controls">
            <div class="flex" style="gap: 3px">
              <upload-task-progress
                v-for="(uTask, i) in uploadService.task.filter((v) => v)"
                :key="i"
                :progress="uTask!.progress / (uTask!.rangeEnd - uTask!.rangeStart)"
                :retries="uTask!.retries"
              />
            </div>
            <caret-right-outlined
              v-if="uploadData.suspending"
              class="ag-transfer-icon"
              @click="uploadService.unsuspend()"
            />
            <pause-outlined
              v-else
              class="ag-transfer-icon"
              @click="uploadService.suspend()"
            />
            <close-outlined class="ag-transfer-icon" @click="uploadService.stop()" />
          </div>
        </div>
        <div class="ag-transfer-bar">
          <a-progress
            :stroke-color="{ '0%': 'var(--blue)', '100%': 'var(--ok)' }"
            :percent="uploadProgress"
            :show-info="false"
            class="no-animation"
          />
          <span class="ag-transfer-size">
            {{ convertFileSize(uploadData.current![0].toString()) }} /
            {{ convertFileSize(uploadData.current![1].toString()) }}
          </span>
        </div>
      </div>

      <div v-for="(dTask, index) in fileStatus?.downloadTasks" :key="index" class="ag-transfer-box">
        <div class="ag-transfer-head">
          <span class="ag-transfer-name">{{ dTask.path.split(/[\\/]/).pop() }}</span>
          <close-outlined
            v-if="dTask.status === 0"
            class="ag-transfer-icon is-danger"
            @click="stopDownloadFileFromUrl(dTask.taskId)"
          />
        </div>
        <div class="ag-transfer-bar">
          <a-progress
            :stroke-color="{ '0%': 'var(--blue)', '100%': 'var(--ok)' }"
            :percent="downloadProgress(dTask)"
            :show-info="false"
          />
          <span class="ag-transfer-size">
            {{ convertFileSize(dTask.current.toString()) }} /
            {{ convertFileSize(dTask.total.toString()) }}
          </span>
        </div>
      </div>

      <div v-if="currentTabs.length > 0" class="ag-file-tabs">
        <a-tabs
          v-model:activeKey="activeTab"
          type="editable-card"
          @edit="onEditTabs"
          @change="(key) => handleChangeTab(key as string)"
        >
          <a-tab-pane v-for="b in currentTabs" :key="b.key" :tab="b.name" :closable="true" />
        </a-tabs>
      </div>

      <p
        v-if="fileStatus?.instanceFileTask && fileStatus.instanceFileTask > 0"
        class="ag-task-status"
      >
        <a-spin size="small" />
        <span>{{ t("TXT_CODE_dd06dea2") + fileStatus?.instanceFileTask + t("TXT_CODE_3e959ce7") }}</span>
      </p>

      <a-spin :spinning="spinning">
        <a-table
          :row-selection="{
            selectedRowKeys: selectedRowKeys,
            onChange: selectChanged
          }"
          :row-key="(record: DataType) => record.name"
          :data-source="dataSource"
          :columns="columns"
          :scroll="{ x: 'max-content' }"
          size="middle"
          :pagination="{
            current: operationForm.current,
            pageSize: operationForm.pageSize,
            total: operationForm.total,
            hideOnSinglePage: true,
            showSizeChanger: true
          }"
          :custom-row="
            (record: DataType) => {
              return {
                onContextmenu: (e: MouseEvent) => handleRightClickRow(e, record as DataType)
              };
            }
          "
          @change="
            (e: any) =>
              handleTableChange({ current: e.current || 0, pageSize: e.pageSize || 0 })
          "
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'name'">
              <button
                type="button"
                class="ag-file-link"
                @click="handleClickFile(record as DataType)"
              >
                <span class="ag-file-icon" :class="{ 'is-dir': record.type === 0 }">
                  <component :is="getFileIcon(record.name, record.type)" />
                </span>
                <span class="ag-file-name-text">{{ record.name }}</span>
              </button>
            </template>
            <template v-if="column.key === 'action'">
              <a-dropdown v-if="isPhone">
                <template #overlay>
                  <a-menu mode="vertical" :items="menuList(record as DataType)"></a-menu>
                </template>
                <a-button size="small">
                  {{ t("TXT_CODE_fe731dfc") }}
                  <DownOutlined />
                </a-button>
              </a-dropdown>
              <div v-else class="ag-row-actions">
                <a-tooltip
                  v-for="(item, i) in (menuList(record as DataType) as any).filter(
                    (menu: any) => !menu.children
                  )"
                  :key="i"
                  :title="item.label"
                >
                  <a-button
                    :icon="item.icon"
                    type="text"
                    size="small"
                    class="ag-file-action-btn"
                    :style="item.style"
                    @click="
                      () => {
                        oneSelected(record.name, record as DataType);
                        item.onClick();
                      }
                    "
                  />
                </a-tooltip>
              </div>
            </template>
          </template>
        </a-table>
      </a-spin>
    </section>
  </div>

  <a-modal
    v-model:open="dialog.show"
    :title="dialog.title"
    :confirm-loading="dialog.loading"
    :style="dialog.style"
    @ok="dialog.ok()"
    @cancel="dialog.cancel()"
  >
    <p>{{ dialog.info }}</p>

    <a-input
      v-if="dialog.mode == ''"
      :ref="dialog.ref"
      v-model:value="dialog.value"
      :placeholder="t('TXT_CODE_4ea93630')"
    />

    <a-space v-if="dialog.mode == 'unzip'" direction="vertical" class="w-100">
      <a-typography-title :level="5">{{ t("TXT_CODE_a6453188") }}</a-typography-title>
      <a-radio-group v-model:value="dialog.unzipmode">
        <a-radio-button value="0">{{ t("TXT_CODE_7907c99") }}</a-radio-button>
        <a-radio-button value="1">{{ t("TXT_CODE_329fb904") }}</a-radio-button>
      </a-radio-group>

      <a-input
        v-if="dialog.unzipmode == '1'"
        v-model:value="dialog.value"
        :placeholder="t('TXT_CODE_377e5535')"
      />
    </a-space>

    <a-space v-if="dialog.mode == 'zip'" direction="vertical" class="w-100">
      <a-input
        :ref="dialog.ref"
        v-model:value="dialog.value"
        :placeholder="t('TXT_CODE_366bad15')"
        addon-after=". zip"
      />
    </a-space>

    <a-space v-if="dialog.mode == 'unzip'" direction="vertical" class="w-100 mt-16">
      <a-typography-title :level="5">{{ t("TXT_CODE_2841f4a") }}</a-typography-title>
      <a-typography-text v-if="getCurrentLang() == 'zh_cn'" type="secondary">
        {{ t("TXT_CODE_b278707d") }}
        <br />
        {{ t("TXT_CODE_48044fc2") }}
        <br />
        {{ t("TXT_CODE_76a82338") }}
      </a-typography-text>
      <a-radio-group v-model:value="dialog.code">
        <a-radio-button value="utf-8">UTF-8</a-radio-button>
        <a-radio-button value="gbk">GBK</a-radio-button>
        <a-radio-button value="big5">BIG5</a-radio-button>
      </a-radio-group>
    </a-space>

    <a-space v-if="dialog.mode == 'zip'" direction="vertical" class="w-100 mt-16">
      <a-typography-text>
        {{ t("TXT_CODE_92ebdc7f") }}
      </a-typography-text>
    </a-space>

    <a-space v-if="dialog.mode == 'permission'" direction="vertical" class="w-100 select-none">
      <a-spin :spinning="permission.loading">
        <div class="flex-between permission">
          <a-checkbox-group
            v-for="item in permission.item"
            :key="item.key"
            v-model:value="permission.data[item.role]"
          >
            <a-row class="direction-column son">
              <a-typography-text class="mb-10">
                <strong>{{ item.key }}</strong>
              </a-typography-text>
              <a-col class="mb-10 options">
                <a-checkbox value="4">{{ t("TXT_CODE_798f592e") }}</a-checkbox>
              </a-col>
              <a-col class="mb-10 options">
                <a-checkbox value="2">{{ t("TXT_CODE_46c4e9ac") }}</a-checkbox>
              </a-col>
              <a-col class="mb-10 options">
                <a-checkbox value="1">{{ t("TXT_CODE_e97669d8") }}</a-checkbox>
              </a-col>
            </a-row>
          </a-checkbox-group>
        </div>
        <a-checkbox v-model:checked="permission.deep" class="mt-15">
          {{ t("TXT_CODE_74fd665e") }}
        </a-checkbox>
      </a-spin>
    </a-space>
  </a-modal>

  <FileEditor
    v-if="daemonId && instanceId"
    ref="FileEditorDialog"
    :daemon-id="daemonId"
    :instance-id="instanceId"
    @save="getFileList"
  />
</template>

<style lang="scss" scoped>
.ag-file-page {
  padding-top: 6px;
  padding-bottom: 36px;
  text-align: left;
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.ag-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(26px, 2.8vw, 33px);
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-count-pill {
  padding: 3px 11px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-file-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.ag-path-cluster {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 360px;
  min-width: 0;
}

.ag-disk-select {
  width: 120px;
  flex-shrink: 0;
}

.ag-path-capsule {
  flex: 1;
  min-width: 0;
  min-height: 38px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 4px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--shadow-card);
  cursor: text;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
  }
}

.ag-path-seg {
  border: none;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12.5px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }
}

.ag-path-sep {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 12px;
  opacity: 0.6;
  user-select: none;
}

.ag-path-input {
  flex: 1;
  font-family: var(--font-mono);
}

.ag-search-capsule {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--shadow-card);
  flex: 0 1 260px;
  min-width: 190px;

  &:focus-within {
    border-color: var(--border-hover);
    background: var(--surface-solid);
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--text);
    font-family: inherit;
    font-size: 13px;

    &::placeholder {
      color: var(--text-3);
    }
  }
}

.ag-search-icon {
  color: var(--text-3);
  font-size: 13px;
}

.ag-file-surface {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  padding: 16px 20px 20px;
  transition: opacity 0.16s ease, border-color 0.16s ease;

  &.is-dragover {
    opacity: 0.65;
    border-style: dashed;
    border-color: var(--blue);
  }
}

.ag-file-tabs {
  margin-bottom: 10px;
}

.ag-transfer-box {
  padding: 12px 14px;
  margin-bottom: 12px;
  border-radius: 16px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.ag-transfer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.ag-transfer-name {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  small {
    margin-left: 6px;
    font-family: var(--font-mono);
    color: var(--text-3);
  }
}

.ag-transfer-controls {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ag-transfer-icon {
  cursor: pointer;
  color: var(--text-2);

  &:hover {
    color: var(--text);
  }

  &.is-danger {
    color: var(--danger);
  }
}

.ag-transfer-bar {
  display: flex;
  align-items: center;
  gap: 10px;

  :deep(.ant-progress) {
    flex: 1;
    margin: 0;
  }
}

.ag-transfer-size {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.ag-task-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  color: var(--blue);
  font-size: 12.5px;
}

.ag-file-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 2px 4px;
  border: none;
  background: transparent;
  color: var(--text);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: color 0.14s ease;

  &:hover {
    color: var(--blue);
  }
}

.ag-file-icon {
  display: inline-flex;
  font-size: 16px;
  color: var(--text-3);

  &.is-dir {
    color: var(--blue);
  }
}

.ag-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.ag-file-action-btn {
  border-radius: var(--radius-pill) !important;
  color: var(--text-2);

  &:hover {
    background: var(--surface-soft) !important;
    color: var(--text);
  }
}

@media (max-width: 760px) {
  .ag-search-capsule {
    flex: 1 1 100%;
  }

  .ag-file-surface {
    padding: 12px;
  }
}

@media (max-width: 350px) {
  .permission {
    flex-direction: column;

    .son {
      width: 100%;
    }
  }
}
</style>
